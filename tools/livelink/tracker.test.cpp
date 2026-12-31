#include "BuildingTracker.h"
#include <cassert>
#include <iostream>

int main()
{
    using namespace PioneerGrid;
    Tracker T;
    Building F{false, "Foundation", 0, 0, 0, 0, 0, 0};
    Building W{true, "Wall", 0, 0, 0, 0, 0, 0};
    T.Observe({F});
    assert(T.Sequence == 0 && T.Foundations == 1);
    T.Observe({W, F, F});
    assert(T.Walls == 1 && T.Foundations == 1 && T.Sequence == 1 && T.Events.back().Added);
    T.Observe({F,W});
    assert(T.Sequence == 1);
    T.Observe({W});
    assert(T.Sequence == 2 && !T.Events.back().Added && T.Events.back().Part == F);
    W.Yaw = 900;
    T.Observe({W,F});
    assert(T.Sequence == 5 && T.Events[2].Added == false && T.Foundations == 1);
    T.Observe({});
    assert(T.Sequence == 7 && !T.Walls && !T.Foundations);
    Snapshot Lots;
    for (int I=0; I<50000; ++I) { F.X = I*8; Lots.insert(F); }
    T.Observe(Lots);
    T.Observe(Lots);
    assert(T.Foundations == 50000 && T.Events.size() == 128 && T.Sequence == 50007);
    std::cout << "LiveLink tracker OK\n";
}
