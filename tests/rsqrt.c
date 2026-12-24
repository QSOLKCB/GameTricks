#include "../include/gt_rsqrt.h"
#include <assert.h>
#include <stdio.h>

int main(void)
{
    const uint32_t seeds[] = {GT_RSQRT_CLASSIC, GT_RSQRT_LOMONT};
    assert(isinf(gt_rsqrt(0.0f, seeds[0], 1)));
    assert(isnan(gt_rsqrt(-1.0f, seeds[0], 1)));
    assert(gt_rsqrt(INFINITY, seeds[0], 1) == 0.0f);
    assert(gt_rsqrt(4.0f, seeds[1], 3) == 0.5f);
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
