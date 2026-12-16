cmake_minimum_required(VERSION 3.22.1)
project(hara_llama LANGUAGES C CXX)

set(CMAKE_CXX_STANDARD 17)
set(CMAKE_CXX_STANDARD_REQUIRED ON)
if(NOT CMAKE_BUILD_TYPE)
    set(CMAKE_BUILD_TYPE Release CACHE STRING "Build type" FORCE)
endif()

# Bangun llama.cpp penuh untuk ARM64 dan stub JNI ringan untuk ABI lain.
# APK universal dengan ABI lengkap mencegah kegagalan instalasi yang membingungkan
# pada perangkat ARM32, emulator x86/x86_64, dan perangkat tanpa dukungan LLM ARM64.
if(ANDROID_ABI STREQUAL "arm64-v8a")
    set(GGML_CPU ON CACHE BOOL "" FORCE)
    set(GGML_CPU_REPACK ON CACHE BOOL "" FORCE)
    if(NOT GGML_CPU_ARM_ARCH)
        set(GGML_CPU_ARM_ARCH "armv8.2-a+dotprod+fp16" CACHE STRING "ARM64 SIMD target" FORCE)
    endif()
    set(GGML_VULKAN OFF CACHE BOOL "" FORCE)
    set(GGML_CUDA OFF CACHE BOOL "" FORCE)
    set(GGML_OPENCL OFF CACHE BOOL "" FORCE)
    set(GGML_NATIVE OFF CACHE BOOL "" FORCE)
    set(GGML_OPENMP OFF CACHE BOOL "" FORCE)
    set(LLAMA_CURL OFF CACHE BOOL "" FORCE)
    set(LLAMA_BUILD_COMMON OFF CACHE BOOL "" FORCE)
    set(LLAMA_BUILD_TESTS OFF CACHE BOOL "" FORCE)
    set(LLAMA_BUILD_EXAMPLES OFF CACHE BOOL "" FORCE)
    set(LLAMA_BUILD_SERVER OFF CACHE BOOL "" FORCE)
    set(LLAMA_BUILD_TOOLS OFF CACHE BOOL "" FORCE)
    set(BUILD_SHARED_LIBS OFF CACHE BOOL "" FORCE)

    add_subdirectory(${CMAKE_CURRENT_SOURCE_DIR}/llama.cpp ${CMAKE_CURRENT_BINARY_DIR}/llama.cpp-build EXCLUDE_FROM_ALL)

    # minSdk 21, sedangkan posix_madvise baru ada di bionic API 23.
    # Header kompatibilitas menyediakan padanan madvise saat kompilasi API 21/22.
    target_compile_options(llama PRIVATE
        "-include" "${CMAKE_CURRENT_SOURCE_DIR}/hara_android_compat.h"
    )

    add_library(hara_llama SHARED
        hara_llama_jni.cpp
    )

    target_include_directories(hara_llama PRIVATE
        ${CMAKE_CURRENT_SOURCE_DIR}/llama.cpp/include
        ${CMAKE_CURRENT_SOURCE_DIR}/llama.cpp/ggml/include
    )

    target_compile_options(hara_llama PRIVATE
        -O3
        -fvisibility=hidden
        -Wno-deprecated-declarations
    )

    # Penyelarasan segmen ELF 16 KB (wajib untuk perangkat Android 15/16 page-size 16 KB)
    target_link_options(hara_llama PRIVATE
        "-Wl,-z,max-page-size=16384"
    )

    find_library(log-lib log)

    target_link_libraries(hara_llama
        llama
        ${log-lib}
    )
else()
    add_library(hara_llama SHARED
        hara_llama_stub.cpp
    )
    target_compile_options(hara_llama PRIVATE
        -O2
        -fvisibility=hidden
    )
    target_link_options(hara_llama PRIVATE
        "-Wl,-z,max-page-size=16384"
    )
endif()
