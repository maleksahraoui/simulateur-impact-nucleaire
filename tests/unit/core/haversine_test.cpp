#include "projetpilote/core/haversine.hpp"

#include <gtest/gtest.h>

#include <cmath>

namespace projetpilote::core {

namespace {

constexpr Coordinate kMontreal{45.5017, -73.5673};
constexpr Coordinate kQuebec{46.8139, -71.2080};
constexpr Coordinate kParis{48.8566, 2.3522};

}  // namespace

TEST(HaversineDistanceM, IdenticalCoordinates_ReturnsZero) {
    EXPECT_DOUBLE_EQ(haversine_distance_m(kMontreal, kMontreal), 0.0);
}

TEST(HaversineDistanceM, EquatorOneDegreeOfLongitude_IsAboutOneEleventhKm) {
    const double d = haversine_distance_m({0.0, 0.0}, {0.0, 1.0});

    // Un degre d'arc a l'equateur sur sphere de rayon kEarthRadiusM.
    const double expected = kEarthRadiusM * detail::kPi / 180.0;
    EXPECT_NEAR(d, expected, 1e-6);
}

TEST(HaversineDistanceM, Antipode_IsHalfCircumference) {
    const double d = haversine_distance_m({0.0, 0.0}, {0.0, 180.0});

    EXPECT_NEAR(d, kEarthRadiusM * detail::kPi, 1e-3);
}

TEST(HaversineDistanceM, PoleToPole_IsHalfCircumference) {
    const double d = haversine_distance_m({90.0, 0.0}, {-90.0, 0.0});

    EXPECT_NEAR(d, kEarthRadiusM * detail::kPi, 1e-3);
}

TEST(HaversineDistanceM, MontrealToQuebec_IsAboutTwoHundredThirtyThreeKm) {
    const double d = haversine_distance_m(kMontreal, kQuebec);

    // Reference geodesique sphere : ~233 km. Tolerance 1 km.
    EXPECT_NEAR(d, 233000.0, 1000.0);
}

TEST(HaversineDistanceM, MontrealToParis_IsAboutFiveThousandFiveHundredKm) {
    const double d = haversine_distance_m(kMontreal, kParis);

    // Reference geodesique sphere : ~5510 km. Tolerance 5 km.
    EXPECT_NEAR(d, 5510000.0, 5000.0);
}

TEST(HaversineDistanceM, Symmetry_DistanceIsIndependentOfOrder) {
    const double ab = haversine_distance_m(kMontreal, kParis);
    const double ba = haversine_distance_m(kParis, kMontreal);

    EXPECT_DOUBLE_EQ(ab, ba);
}

TEST(HaversineDistanceM, ResultIsAlwaysNonNegative) {
    const double d1 = haversine_distance_m({-45.0, -120.0}, {45.0, 60.0});
    const double d2 = haversine_distance_m({10.0, 20.0}, {10.0, 20.0001});

    EXPECT_GE(d1, 0.0);
    EXPECT_GE(d2, 0.0);
}

}  // namespace projetpilote::core
