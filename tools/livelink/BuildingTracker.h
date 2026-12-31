#pragma once
#include <cstdint>
#include <deque>
#include <string>
#include <unordered_set>

namespace PioneerGrid
{
struct Building
{
    bool Wall;
    std::string Type;
    int X, Y, Z; // centimetres
    int Pitch, Yaw, Roll; // tenths of a degree
    bool operator==(const Building&) const = default;
};

struct BuildingHash
{
    size_t operator()(const Building& B) const
    {
        size_t H = std::hash<std::string>{}(B.Type);
        for (int V : {B.X, B.Y, B.Z, B.Pitch, B.Yaw, B.Roll})
            H ^= std::hash<int>{}(V) + 0x9e3779b9u + (H << 6) + (H >> 2);
        return H;
    }
};

using Snapshot = std::unordered_set<Building, BuildingHash>;
struct Change
{
    std::uint64_t Id;
    bool Added;
    Building Part;
};

class Tracker
{
    Snapshot Previous;
    void Record(bool Added, const Building& Part)
    {
        if (Events.size() == 128) Events.pop_front();
        Events.push_back({++Sequence, Added, Part});
    }
public:
    std::deque<Change> Events;
    std::uint64_t Sequence = 0, Samples = 0;
    size_t Walls = 0, Foundations = 0;

    void Observe(Snapshot Current)
    {
        if (Samples)
            for (const auto& Part : Previous)
                if (!Current.contains(Part)) Record(false, Part);
        Walls = 0;
        for (const auto& Part : Current)
        {
            if (Part.Wall) ++Walls;
            if (Samples && !Previous.contains(Part)) Record(true, Part);
        }
        Foundations = Current.size() - Walls;
        Previous.swap(Current);
        ++Samples;
    }
};
}
