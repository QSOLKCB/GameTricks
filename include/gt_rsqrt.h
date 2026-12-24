#ifndef GT_RSQRT_H
#define GT_RSQRT_H

/* C99. Requires IEEE 754 binary32 with the same byte order as uint32_t.
 * Use ordinary floating-point semantics and disable contraction for JS parity.
 * The default fallback preserves sqrtf behaviour for zero and non-normal inputs.
 */
#include <float.h>
#include <math.h>
#include <stdint.h>
#include <string.h>

#define GT_RSQRT_CLASSIC UINT32_C(0x5f3759df)
#define GT_RSQRT_LOMONT  UINT32_C(0x5f375a86)

static inline float gt_rsqrt(float x, uint32_t seed, unsigned steps)
{
    if (sizeof(float) != sizeof(uint32_t) || FLT_RADIX != 2 ||
        FLT_MANT_DIG != 24 || FLT_MAX_EXP != 128 ||
        !(x >= FLT_MIN && x <= FLT_MAX) || steps > 2 ||
        (seed != GT_RSQRT_CLASSIC && seed != GT_RSQRT_LOMONT)) {
        return 1.0f / sqrtf(x);
    }
    uint32_t word;
    memcpy(&word, &x, sizeof word);
    word = seed - (word >> 1);
    float y;
    memcpy(&y, &word, sizeof y);
    for (unsigned i = 0; i < steps; ++i) {
        y = (float)(y * (1.5 - 0.5 * x * y * y));
    }
    return y;
}
#endif
