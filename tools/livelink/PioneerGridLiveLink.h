#pragma once
#include "BuildingTracker.h"
#include "FGBuildableSubsystem.h"
#include "FGLightweightBuildableSubsystem.h"
#include "Buildables/FGBuildableFoundation.h"
#include "Buildables/FGBuildableWall.h"
#include "Dom/JsonObject.h"
#include "Engine/World.h"
#include "Scene.h"

namespace PioneerGrid
{
struct Probe
{
    TWeakObjectPtr<UWorld> World;
    FString Session = FGuid::NewGuid().ToString();
    Tracker Data;
    double Last = 0;
    double ScanMs = 0;

    static void Collect(Snapshot& Parts, UClass* Class, const FTransform& Transform)
    {
        if (!IsValid(Class)) return;
        const bool Wall = Class->IsChildOf(AFGBuildableWall::StaticClass());
        if (!Wall && !Class->IsChildOf(AFGBuildableFoundation::StaticClass())) return;
        const FVector P = Transform.GetLocation();
        const FRotator R = Transform.Rotator();
        auto Angle = [](double Degrees) -> int { return (FMath::RoundToInt(Degrees * 10) + 3600) % 3600; };
        Parts.insert(Building{Wall, TCHAR_TO_UTF8(*Class->GetName()),
            int(FMath::RoundToInt(P.X)), int(FMath::RoundToInt(P.Y)), int(FMath::RoundToInt(P.Z)),
            Angle(R.Pitch), Angle(R.Yaw), Angle(R.Roll)});
    }

    bool Read(UWorld* Current)
    {
        if (!IsValid(Current) || !Current->HasBegunPlay() || Current->GetNetMode() == NM_Client) return false;
        auto* Lightweight = AFGLightweightBuildableSubsystem::Get(Current);
        auto* Regular = AFGBuildableSubsystem::Get(Current);
        if (!IsValid(Lightweight) || !IsValid(Regular)) return false;
        if (World.Get() != Current)
        {
            *this = Probe{};
            World = Current;
        }
        const double Start = FPlatformTime::Seconds();
        if (Data.Samples && Start - Last < 1.0) return true;
        Snapshot Parts;
        Parts.reserve(Data.Foundations + Data.Walls);
        for (const auto& Pair : Lightweight->GetAllLightweightBuildableInstances())
        {
            UClass* Class = Pair.Key.Get();
            for (const auto& Instance : Pair.Value)
                if (Instance.IsValid()) Collect(Parts, Class, Instance.Transform);
        }
        for (auto* Actor : Regular->GetAllBuildablesRef())
            if (IsValid(Actor) && !Actor->IsActorBeingDestroyed())
                Collect(Parts, Actor->GetClass(), Actor->GetActorTransform());
        Data.Observe(MoveTemp(Parts));
        Last = Start;
        ScanMs = (FPlatformTime::Seconds() - Start) * 1000;
        return true;
    }
};

inline void Buildings(UObject* Context, FRequestData, TArray<TSharedPtr<FJsonValue>>& Out)
{
    check(IsInGameThread());
    static Probe State;
    auto Result = MakeShared<FJsonObject>();
    Out.Add(MakeShared<FJsonValueObject>(Result));
    if (!State.Read(IsValid(Context) ? Context->GetWorld() : nullptr))
    {
        Result->SetBoolField(TEXT("ready"), false);
        return;
    }
    Result->SetBoolField(TEXT("ready"), true);
    Result->SetStringField(TEXT("session"), State.Session);
    Result->SetNumberField(TEXT("sample"), State.Data.Samples);
    Result->SetNumberField(TEXT("scanMs"), State.ScanMs);
    Result->SetNumberField(TEXT("foundations"), State.Data.Foundations);
    Result->SetNumberField(TEXT("walls"), State.Data.Walls);
    Result->SetNumberField(TEXT("sequence"), State.Data.Sequence);
    TArray<TSharedPtr<FJsonValue>> Events;
    for (const auto& Change : State.Data.Events)
    {
        const auto& Part = Change.Part;
        auto Item = MakeShared<FJsonObject>();
        Item->SetNumberField(TEXT("id"), Change.Id);
        Item->SetBoolField(TEXT("added"), Change.Added);
        Item->SetBoolField(TEXT("wall"), Part.Wall);
        Item->SetStringField(TEXT("type"), UTF8_TO_TCHAR(Part.Type.c_str()));
        Item->SetNumberField(TEXT("x"), Part.X);
        Item->SetNumberField(TEXT("y"), Part.Y);
        Item->SetNumberField(TEXT("z"), Part.Z);
        Events.Add(MakeShared<FJsonValueObject>(Item));
    }
    Result->SetArrayField(TEXT("events"), Events);
}
}
