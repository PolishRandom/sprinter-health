#pragma once
#include <math.h>
#include <stdint.h>

struct RpmStats {
  uint32_t count = 0;
  float low = INFINITY, mean = 0, m2 = 0;
  void add(float v) {
    if (v < low) low = v;
    float delta = v - mean;
    mean += delta / ++count;
    m2 += delta * (v - mean);
  }
  float deviation() const { return count ? sqrtf(m2 / count) : NAN; }
};

inline uint32_t windowMs(uint32_t elapsed) {
  return elapsed < 60000 ? 15000 : 60000;
}
