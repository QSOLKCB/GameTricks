#include "../include/gt_rsqrt.h"
#include <assert.h>
#include <stdio.h>

int main(int argc, char **argv)
{
    const uint32_t seeds[] = {GT_RSQRT_CLASSIC, GT_RSQRT_LOMONT};
    assert(isinf(gt_rsqrt(0.0f, seeds[0], 1)));
    assert(isnan(gt_rsqrt(-1.0f, seeds[0], 1)));
    assert(gt_rsqrt(INFINITY, seeds[0], 1) == 0.0f);
    assert(gt_rsqrt(4.0f, seeds[1], 3) == 0.5f);
    assert(isinf(gt_rsqrt(-0.0f, seeds[0], 1)) && signbit(gt_rsqrt(-0.0f, seeds[0], 1)));
    assert(isnan(gt_rsqrt(NAN, seeds[1], 0)));
    assert(gt_rsqrt(4.0f, 0, 1) == 0.5f);
    const float sub = nextafterf(FLT_MIN, 0.0f);
    assert(gt_rsqrt(sub, seeds[0], 2) == 1.0f / sqrtf(sub));
    if (argc == 2 && strcmp(argv[1], "--edges") == 0) {
        for (unsigned id = 0; id < 2; ++id) {
            for (unsigned steps = 0; steps < 3; ++steps) {
                for (int e = -126; e <= 127; ++e) {
                    const float x = ldexpf(1.0f, e);
                    float y[] = {gt_rsqrt(x, seeds[id], steps),
                                 gt_rsqrt(x * 0x1.fffffep0f, seeds[id], steps)};
                    if (fwrite(y, sizeof(float), 2, stdout) != 2) return 1;
                }
            }
        }
        return 0;
    }
    for (unsigned id = 0; id < 2; ++id) {
        for (unsigned steps = 0; steps < 3; ++steps) {
            for (unsigned i = 0; i <= 4096; ++i) {
                float x = 1.0f + 3.0f * i / 4096.0f;
                float y = gt_rsqrt(x, seeds[id], steps);
                if (fwrite(&y, sizeof y, 1, stdout) != 1) return 1;
            }
        }
    }
    return 0;
}
