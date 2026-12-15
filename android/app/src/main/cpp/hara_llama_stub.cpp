/* Stub ringan JNI untuk perangkat Android 32-bit (armeabi-v7a).
 * Memastikan APK universal tetap terinstal mulus pada perangkat 32-bit
 * sambil mengarahkan LLM offline GGUF (butuh ARM64) secara aman ke mode 0 MB / Cloud API. */

#include <jni.h>

extern "C" {

JNIEXPORT void JNICALL
Java_id_hara_app_LocalLlmPlugin_nativeInitBackend(JNIEnv * /*env*/, jobject /*thiz*/) {
}

JNIEXPORT jboolean JNICALL
Java_id_hara_app_LocalLlmPlugin_nativeLoadModel(
    JNIEnv * /*env*/, jobject /*thiz*/, jstring /*jpath*/, jint /*n_ctx*/, jint /*n_threads*/
) {
    return JNI_FALSE;
}

JNIEXPORT void JNICALL
Java_id_hara_app_LocalLlmPlugin_nativeUnloadModel(JNIEnv * /*env*/, jobject /*thiz*/) {
}

JNIEXPORT jboolean JNICALL
Java_id_hara_app_LocalLlmPlugin_nativeIsLoaded(JNIEnv * /*env*/, jobject /*thiz*/) {
    return JNI_FALSE;
}

JNIEXPORT void JNICALL
Java_id_hara_app_LocalLlmPlugin_nativeStop(JNIEnv * /*env*/, jobject /*thiz*/) {
}

JNIEXPORT void JNICALL
Java_id_hara_app_LocalLlmPlugin_nativeClearKvCache(JNIEnv * /*env*/, jobject /*thiz*/) {
}

JNIEXPORT jint JNICALL
Java_id_hara_app_LocalLlmPlugin_nativeGetLastCacheReused(JNIEnv * /*env*/, jobject /*thiz*/) {
    return 0;
}

JNIEXPORT jstring JNICALL
Java_id_hara_app_LocalLlmPlugin_nativeApplyChatTemplate(
    JNIEnv * env, jobject /*thiz*/, jobjectArray /*jroles*/, jobjectArray /*jcontents*/, jboolean /*add_assistant*/
) {
    return env->NewStringUTF("");
}

JNIEXPORT jint JNICALL
Java_id_hara_app_LocalLlmPlugin_nativeGenerate(
    JNIEnv * /*env*/, jobject /*thiz*/, jstring /*jprompt*/, jint /*max_tokens*/,
    jfloat /*temperature*/, jfloat /*top_p*/, jfloat /*repeat_penalty*/, jobject /*callback*/
) {
    return -1;
}

}
