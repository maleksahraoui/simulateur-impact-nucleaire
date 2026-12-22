#include "projetpilote/core/coordinate.hpp"

#include <gtest/gtest.h>

namespace projetpilote::core {

TEST(Coordinate, Construction_LatitudeLongitude_StoresExactValues) {
    const Coordinate point{45.5, -73.5};

    EXPECT_DOUBLE_EQ(point.lat, 45.5);
    EXPECT_DOUBLE_EQ(point.lon, -73.5);
}

TEST(IsValidCoordinate, MontrealCoordinates_ReturnsTrue) {
    EXPECT_TRUE(is_valid_coordinate({45.5, -73.5}));
}

TEST(IsValidCoordinate, EquatorPrimeMeridian_ReturnsTrue) {
    EXPECT_TRUE(is_valid_coordinate({0.0, 0.0}));
}

TEST(IsValidCoordinate, NorthPole_ReturnsTrue) {
    EXPECT_TRUE(is_valid_coordinate({90.0, 0.0}));
}

TEST(IsValidCoordinate, AntiMeridian_ReturnsTrue) {
    EXPECT_TRUE(is_valid_coordinate({0.0, 180.0}));
    EXPECT_TRUE(is_valid_coordinate({0.0, -180.0}));
}

TEST(IsValidCoordinate, LatitudeAboveNinety_ReturnsFalse) {
    EXPECT_FALSE(is_valid_coordinate({90.01, 0.0}));
}

TEST(IsValidCoordinate, LatitudeBelowMinusNinety_ReturnsFalse) {
    EXPECT_FALSE(is_valid_coordinate({-90.01, 0.0}));
}

TEST(IsValidCoordinate, LongitudeAboveOneEighty_ReturnsFalse) {
    EXPECT_FALSE(is_valid_coordinate({0.0, 180.01}));
}

TEST(IsValidCoordinate, LongitudeBelowMinusOneEighty_ReturnsFalse) {
    EXPECT_FALSE(is_valid_coordinate({0.0, -180.01}));
}

}  // namespace projetpilote::core
