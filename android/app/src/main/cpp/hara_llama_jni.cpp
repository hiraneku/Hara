#include <jni.h>
#include <android/log.h>
#include <atomic>
#include <cstdint>
#include <cstring>
#include <mutex>
#include <string>
#include <vector>

#include "llama.h"

#define HARA_TAG "HaraLlamaJNI"
#define LOGI(...) __android_log_print(ANDROID_LOG_INFO,  HARA_TAG, __VA_ARGS__)
#define LOGE(...) __android_log_print(ANDROID_LOG_ERROR, HARA_TAG, __VA_ARGS__)

namespace {

std::mutex g_mutex;
llama_model * g_model = nullptr;
llama_context * g_ctx = nullptr;
std::vector<llama_token> g_cached_tokens;
int32_t g_last_reused_tokens = 0;
std::atomic<bool> g_backend_ready{false};
std::atomic<bool> g_stop_flag{false};

bool abort_callback_fn(void * /*data*/) {
    return g_stop_flag.load(std::memory_order_relaxed);
}

/* Hitung panjang awalan UTF-8 yang valid dan utuh (tidak memotong multibyte/emoji). */
size_t utf8_complete_prefix_len(const std::string & s) {
    size_t i = 0;
    const size_t n = s.size();
    while (i < n) {
        const unsigned char c = static_cast<unsigned char>(s[i]);
        size_t need = 1;
        if ((c & 0x80) == 0x00) need = 1;
        else if ((c & 0xE0) == 0xC0) need = 2;
        else if ((c & 0xF0) == 0xE0) need = 3;
        else if ((c & 0xF8) == 0xF0) need = 4;
        else { i += 1; continue; }
        if (i + need > n) break;
        i += need;
    }
    return i;
}

void emit_utf8_chunk(JNIEnv * env, jobject callback, jmethodID on_bytes_mid, const std::string & chunk) {
    if (chunk.empty() || !callback || !on_bytes_mid) return;
    const jsize len = static_cast<jsize>(chunk.size());
    jbyteArray arr = env->NewByteArray(len);
    if (!arr) return;
    env->SetByteArrayRegion(arr, 0, len, reinterpret_cast<const jbyte *>(chunk.data()));
    env->CallVoidMethod(callback, on_bytes_mid, arr);
    env->DeleteLocalRef(arr);
    if (env->ExceptionCheck()) {
        env->ExceptionClear();
    }
}

void unload_locked() {
    g_cached_tokens.clear();
    g_last_reused_tokens = 0;
    if (g_ctx) {
        llama_free(g_ctx);
        g_ctx = nullptr;
    }
    if (g_model) {
        llama_model_free(g_model);
        g_model = nullptr;
    }
}

std::string fallback_chatml(const std::vector<std::string> & roles,
                            const std::vector<std::string> & contents,
                            bool add_assistant) {
    std::string out;
    const size_t n = std::min(roles.size(), contents.size());
    for (size_t i = 0; i < n; ++i) {
        out += "<|im_start|>";
        out += roles[i];
        out += "\n";
        out += contents[i];
        out += "<|im_end|>\n";
    }
    if (add_assistant) {
        out += "<|im_start|>assistant\n";
    }
    return out;
}

} // namespace

extern "C" {

JNIEXPORT void JNICALL
Java_id_hara_app_LocalLlmPlugin_nativeInitBackend(JNIEnv * /*env*/, jobject /*thiz*/) {
    bool expected = false;
    if (g_backend_ready.compare_exchange_strong(expected, true)) {
        llama_backend_init();
        LOGI("llama.cpp backend initialized (version: %s)", llama_version());
    }
}

JNIEXPORT jboolean JNICALL
Java_id_hara_app_LocalLlmPlugin_nativeLoadModel(
    JNIEnv * env,
    jobject /*thiz*/,
    jstring jpath,
    jint n_ctx,
    jint n_threads
) {
    if (!jpath) return JNI_FALSE;
    const char * cpath = env->GetStringUTFChars(jpath, nullptr);
    if (!cpath) return JNI_FALSE;
    std::string model_path(cpath);
    env->ReleaseStringUTFChars(jpath, cpath);

    std::lock_guard<std::mutex> lock(g_mutex);
    if (!g_backend_ready.load()) {
        llama_backend_init();
        g_backend_ready.store(true);
    }

    unload_locked();

    llama_model_params mparams = llama_model_default_params();
    mparams.n_gpu_layers = 0;

    g_model = llama_model_load_from_file(model_path.c_str(), mparams);
    if (!g_model) {
        LOGE("Gagal memuat model GGUF: %s", model_path.c_str());
        return JNI_FALSE;
    }

    const int safe_ctx = (n_ctx >= 512 && n_ctx <= 16384) ? n_ctx : 4096;
    const int safe_threads = (n_threads >= 1 && n_threads <= 16) ? n_threads : 4;

    llama_context_params cparams = llama_context_default_params();
    cparams.n_ctx = static_cast<uint32_t>(safe_ctx);
    cparams.n_batch = 512;
    cparams.n_ubatch = 512;
    cparams.n_threads = safe_threads;
    cparams.n_threads_batch = safe_threads;
    cparams.flash_attn_type = LLAMA_FLASH_ATTN_TYPE_AUTO;
    cparams.no_perf = true;
    cparams.abort_callback = abort_callback_fn;
    cparams.abort_callback_data = nullptr;

    g_ctx = llama_init_from_model(g_model, cparams);
    if (!g_ctx) {
        LOGE("Gagal membuat llama_context untuk model: %s", model_path.c_str());
        llama_model_free(g_model);
        g_model = nullptr;
        return JNI_FALSE;
    }

    LOGI("Model GGUF termuat (ctx=%d, threads=%d)", safe_ctx, safe_threads);
    return JNI_TRUE;
}

JNIEXPORT void JNICALL
Java_id_hara_app_LocalLlmPlugin_nativeUnloadModel(JNIEnv * /*env*/, jobject /*thiz*/) {
    g_stop_flag.store(true, std::memory_order_relaxed);
    std::lock_guard<std::mutex> lock(g_mutex);
    unload_locked();
    g_stop_flag.store(false, std::memory_order_relaxed);
    LOGI("Model GGUF dilepas dari RAM");
}

JNIEXPORT jboolean JNICALL
Java_id_hara_app_LocalLlmPlugin_nativeIsLoaded(JNIEnv * /*env*/, jobject /*thiz*/) {
    std::lock_guard<std::mutex> lock(g_mutex);
    return (g_model != nullptr && g_ctx != nullptr) ? JNI_TRUE : JNI_FALSE;
}

JNIEXPORT void JNICALL
Java_id_hara_app_LocalLlmPlugin_nativeStop(JNIEnv * /*env*/, jobject /*thiz*/) {
    g_stop_flag.store(true, std::memory_order_relaxed);
}

JNIEXPORT void JNICALL
Java_id_hara_app_LocalLlmPlugin_nativeClearKvCache(JNIEnv * /*env*/, jobject /*thiz*/) {
    std::lock_guard<std::mutex> lock(g_mutex);
    if (g_ctx) {
        llama_memory_t mem = llama_get_memory(g_ctx);
        if (mem) llama_memory_clear(mem, true);
    }
    g_cached_tokens.clear();
    g_last_reused_tokens = 0;
}

JNIEXPORT jint JNICALL
Java_id_hara_app_LocalLlmPlugin_nativeGetLastCacheReused(JNIEnv * /*env*/, jobject /*thiz*/) {
    std::lock_guard<std::mutex> lock(g_mutex);
    return static_cast<jint>(g_last_reused_tokens);
}

JNIEXPORT jstring JNICALL
Java_id_hara_app_LocalLlmPlugin_nativeApplyChatTemplate(
    JNIEnv * env,
    jobject /*thiz*/,
    jobjectArray jroles,
    jobjectArray jcontents,
    jboolean add_assistant
) {
    std::vector<std::string> roles;
    std::vector<std::string> contents;

    const jsize count = (jroles && jcontents)
        ? std::min(env->GetArrayLength(jroles), env->GetArrayLength(jcontents))
        : 0;

    roles.reserve(static_cast<size_t>(count));
    contents.reserve(static_cast<size_t>(count));

    for (jsize i = 0; i < count; ++i) {
        auto r = static_cast<jstring>(env->GetObjectArrayElement(jroles, i));
        auto c = static_cast<jstring>(env->GetObjectArrayElement(jcontents, i));
        const char * cr = r ? env->GetStringUTFChars(r, nullptr) : nullptr;
        const char * cc = c ? env->GetStringUTFChars(c, nullptr) : nullptr;
        roles.emplace_back(cr ? cr : "user");
        contents.emplace_back(cc ? cc : "");
        if (cr) env->ReleaseStringUTFChars(r, cr);
        if (cc) env->ReleaseStringUTFChars(c, cc);
        if (r) env->DeleteLocalRef(r);
        if (c) env->DeleteLocalRef(c);
    }

    std::lock_guard<std::mutex> lock(g_mutex);
    std::string formatted;

    if (g_model && !roles.empty()) {
        const char * tmpl = llama_model_chat_template(g_model, nullptr);
        if (tmpl && tmpl[0] != '\0') {
            std::vector<llama_chat_message> msgs(roles.size());
            for (size_t i = 0; i < roles.size(); ++i) {
                msgs[i].role = roles[i].c_str();
                msgs[i].content = contents[i].c_str();
            }
            int32_t needed = llama_chat_apply_template(
                tmpl, msgs.data(), msgs.size(), add_assistant == JNI_TRUE, nullptr, 0
            );
            if (needed > 0) {
                std::vector<char> buf(static_cast<size_t>(needed) + 16, 0);
                int32_t written = llama_chat_apply_template(
                    tmpl, msgs.data(), msgs.size(), add_assistant == JNI_TRUE,
                    buf.data(), static_cast<int32_t>(buf.size())
                );
                if (written > 0) {
                    formatted.assign(buf.data(), static_cast<size_t>(written));
                }
            }
        }
    }

    if (formatted.empty()) {
        formatted = fallback_chatml(roles, contents, add_assistant == JNI_TRUE);
    }

    return env->NewStringUTF(formatted.c_str());
}

JNIEXPORT jint JNICALL
Java_id_hara_app_LocalLlmPlugin_nativeGenerate(
    JNIEnv * env,
    jobject /*thiz*/,
    jstring jprompt,
    jint max_tokens,
    jfloat temperature,
    jfloat top_p,
    jfloat repeat_penalty,
    jobject callback
) {
    if (!jprompt) return -1;
    const char * cprompt = env->GetStringUTFChars(jprompt, nullptr);
    if (!cprompt) return -1;
    std::string prompt(cprompt);
    env->ReleaseStringUTFChars(jprompt, cprompt);

    jmethodID on_bytes_mid = nullptr;
    if (callback) {
        jclass cls = env->GetObjectClass(callback);
        if (cls) {
            on_bytes_mid = env->GetMethodID(cls, "onTokenBytes", "([B)V");
            env->DeleteLocalRef(cls);
        }
    }

    g_stop_flag.store(false, std::memory_order_relaxed);
    std::lock_guard<std::mutex> lock(g_mutex);

    if (!g_model || !g_ctx) {
        return -2;
    }

    const llama_vocab * vocab = llama_model_get_vocab(g_model);
    if (!vocab) return -3;

    /* Tokenisasi prompt */
    int32_t n_prompt = -llama_tokenize(
        vocab, prompt.c_str(), static_cast<int32_t>(prompt.size()),
        nullptr, 0, true, true
    );
    if (n_prompt <= 0) return -4;

    const uint32_t n_ctx = llama_n_ctx(g_ctx);
    std::vector<llama_token> tokens(static_cast<size_t>(n_prompt));
    if (llama_tokenize(
            vocab, prompt.c_str(), static_cast<int32_t>(prompt.size()),
            tokens.data(), static_cast<int32_t>(tokens.size()), true, true
        ) < 0) {
        return -5;
    }

    /* Pangkas awalan bila melebihi kapasitas konteks */
    const int32_t safe_max_gen = std::max(16, std::min(static_cast<int32_t>(max_tokens), 2048));
    if (tokens.size() >= n_ctx - 16) {
        const size_t keep = (n_ctx > 64) ? (n_ctx - 64) : 16;
        tokens.erase(tokens.begin(), tokens.end() - static_cast<std::ptrdiff_t>(keep));
    }

    /* Fase 6.1 — KV-Cache Prefix Reuse (Longest Common Prefix) */
    llama_memory_t mem = llama_get_memory(g_ctx);
    size_t lcp = 0;
    const size_t max_common = std::min(g_cached_tokens.size(), tokens.size());
    while (lcp < max_common && g_cached_tokens[lcp] == tokens[lcp]) {
        ++lcp;
    }
    /* Minimal 1 token terakhir tetap di-decode ulang agar logits sampling segar */
    if (lcp > 0 && lcp >= tokens.size()) {
        lcp = tokens.size() - 1;
    }

    if (mem) {
        if (lcp == 0) {
            llama_memory_clear(mem, true);
            g_cached_tokens.clear();
        } else if (lcp < g_cached_tokens.size()) {
            /* Hapus hanya suffix [lcp, inf); bila arsitektur recurrent menolak partial rm, fallback clear */
            if (!llama_memory_seq_rm(mem, 0, static_cast<llama_pos>(lcp), -1)) {
                llama_memory_clear(mem, true);
                g_cached_tokens.clear();
                lcp = 0;
            } else {
                g_cached_tokens.resize(lcp);
            }
        }
    } else {
        g_cached_tokens.clear();
        lcp = 0;
    }

    g_last_reused_tokens = static_cast<int32_t>(lcp);
    LOGI("KV-Cache Prefix Reuse: reused=%zu / prompt=%zu tokens", lcp, tokens.size());

    /* Prefill bertahap hanya untuk token suffix [lcp .. tokens.size() - 1] dengan posisi eksplisit */
    const size_t chunk_size = 512;
    llama_batch prefill_batch = llama_batch_init(static_cast<int32_t>(chunk_size), 0, 1);
    for (size_t pos = lcp; pos < tokens.size(); pos += chunk_size) {
        if (g_stop_flag.load(std::memory_order_relaxed)) {
            llama_batch_free(prefill_batch);
            return 0;
        }
        const int32_t take = static_cast<int32_t>(std::min(chunk_size, tokens.size() - pos));
        prefill_batch.n_tokens = take;
        for (int32_t j = 0; j < take; ++j) {
            prefill_batch.token[j] = tokens[pos + static_cast<size_t>(j)];
            prefill_batch.pos[j] = static_cast<llama_pos>(pos + static_cast<size_t>(j));
            prefill_batch.n_seq_id[j] = 1;
            prefill_batch.seq_id[j][0] = 0;
            prefill_batch.logits[j] = ((pos + static_cast<size_t>(j) + 1) == tokens.size()) ? 1 : 0;
        }
        if (llama_decode(g_ctx, prefill_batch) != 0) {
            llama_batch_free(prefill_batch);
            if (mem) llama_memory_clear(mem, true);
            g_cached_tokens.clear();
            return g_stop_flag.load() ? 0 : -6;
        }
        g_cached_tokens.insert(
            g_cached_tokens.end(),
            tokens.begin() + static_cast<std::ptrdiff_t>(pos),
            tokens.begin() + static_cast<std::ptrdiff_t>(pos + static_cast<size_t>(take))
        );
    }
    llama_batch_free(prefill_batch);

    /* Rakit sampler chain optimal: top_k SEBELUM penalties agar tidak memindai seluruh 248K vocab */
    auto sparams = llama_sampler_chain_default_params();
    llama_sampler * smpl = llama_sampler_chain_init(sparams);

    const float safe_rep = (repeat_penalty >= 1.0f && repeat_penalty <= 2.0f) ? repeat_penalty : 1.12f;

    if (temperature <= 0.05f) {
        if (safe_rep > 1.001f) {
            llama_sampler_chain_add(smpl, llama_sampler_init_top_k(32));
            llama_sampler_chain_add(
                smpl,
                llama_sampler_init_penalties(
                    llama_vocab_n_tokens(vocab),
                    64,
                    safe_rep,
                    0.0f,
                    0.0f
                )
            );
        }
        llama_sampler_chain_add(smpl, llama_sampler_init_greedy());
    } else {
        llama_sampler_chain_add(smpl, llama_sampler_init_top_k(40));
        if (safe_rep > 1.001f) {
            llama_sampler_chain_add(
                smpl,
                llama_sampler_init_penalties(
                    llama_vocab_n_tokens(vocab),
                    64,
                    safe_rep,
                    0.0f,
                    0.0f
                )
            );
        }
        const float safe_top_p = (top_p > 0.05f && top_p <= 1.0f) ? top_p : 0.9f;
        /* min_p (0.05) memangkas kandidat token probabilitas rendah penyebab halusinasi pada model 1B-4B */
        llama_sampler_chain_add(smpl, llama_sampler_init_min_p(0.05f, 1));
        llama_sampler_chain_add(smpl, llama_sampler_init_top_p(safe_top_p, 1));
        llama_sampler_chain_add(smpl, llama_sampler_init_temp(temperature));
        llama_sampler_chain_add(smpl, llama_sampler_init_dist(LLAMA_DEFAULT_SEED));
    }

    int32_t generated = 0;
    std::string pending_utf8;
    std::string tail_guard;
    char piece_buf[256];
    llama_batch gen_batch = llama_batch_init(1, 0, 1);

    for (int32_t step = 0; step < safe_max_gen; ++step) {
        if (g_stop_flag.load(std::memory_order_relaxed)) break;
        const size_t cur_pos = tokens.size() + static_cast<size_t>(generated);
        if (cur_pos >= n_ctx - 2) break;

        llama_token tok = llama_sampler_sample(smpl, g_ctx, -1);
        if (llama_vocab_is_eog(vocab, tok)) break;

        llama_sampler_accept(smpl, tok);

        int32_t n_piece = llama_token_to_piece(vocab, tok, piece_buf, sizeof(piece_buf), 0, false);
        if (n_piece > 0) {
            std::string piece(piece_buf, static_cast<size_t>(n_piece));
            tail_guard += piece;
            if (tail_guard.size() > 32) {
                tail_guard.erase(0, tail_guard.size() - 32);
            }
            /* Hentikan segera jika model mulai membocorkan delimiter percakapan mentah */
            if (tail_guard.find("<|im_end|>") != std::string::npos
                || tail_guard.find("<|im_start|>") != std::string::npos
                || tail_guard.find("<|endoftext|>") != std::string::npos) {
                break;
            }
            pending_utf8 += piece;
            const size_t valid_len = utf8_complete_prefix_len(pending_utf8);
            if (valid_len > 0) {
                emit_utf8_chunk(env, callback, on_bytes_mid, pending_utf8.substr(0, valid_len));
                pending_utf8.erase(0, valid_len);
            }
        }

        gen_batch.n_tokens = 1;
        gen_batch.token[0] = tok;
        gen_batch.pos[0] = static_cast<llama_pos>(cur_pos);
        gen_batch.n_seq_id[0] = 1;
        gen_batch.seq_id[0][0] = 0;
        gen_batch.logits[0] = 1;
        if (llama_decode(g_ctx, gen_batch) != 0) {
            break;
        }
        g_cached_tokens.push_back(tok);
        ++generated;
    }

    llama_batch_free(gen_batch);

    if (!pending_utf8.empty()) {
        emit_utf8_chunk(env, callback, on_bytes_mid, pending_utf8);
    }

    llama_sampler_free(smpl);
    return generated;
}

} // extern "C"
