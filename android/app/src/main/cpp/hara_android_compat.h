/* Kompabilitas bionic untuk membangun llama.cpp dengan minSdk 21.
 * posix_madvise dan konstanta POSIX_MADV baru tersedia di Android API 23.
 * Di API 21/22 padanannya adalah madvise/MADV_* dari <sys/mman.h>. */
#pragma once

#include <sys/mman.h>

#ifndef POSIX_MADV_WILLNEED
#define POSIX_MADV_WILLNEED MADV_WILLNEED
#endif
#ifndef POSIX_MADV_RANDOM
#define POSIX_MADV_RANDOM MADV_RANDOM
#endif
#ifndef POSIX_MADV_SEQUENTIAL
#define POSIX_MADV_SEQUENTIAL MADV_SEQUENTIAL
#endif
#ifndef POSIX_MADV_NORMAL
#define POSIX_MADV_NORMAL MADV_NORMAL
#endif
#ifndef POSIX_MADV_DONTNEED
#define POSIX_MADV_DONTNEED MADV_DONTNEED
#endif

#if defined(__ANDROID__) && defined(__ANDROID_API__) && __ANDROID_API__ < 23
static inline int posix_madvise(void * addr, size_t len, int advice) {
    return madvise(addr, len, advice);
}
#endif
