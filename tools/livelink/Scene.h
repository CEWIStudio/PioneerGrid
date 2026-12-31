#pragma once
#include "Buildables/FGBuildableConveyorBelt.h"
#include "Buildables/FGBuildablePipeline.h"
#include "FGFactoryConnectionComponent.h"
#include "FGFactoryColoringTypes.h"
#include "Components/SplineComponent.h"
#include "Serialization/JsonWriter.h"

namespace PioneerGrid
{
// Compact rows avoid allocating one FJsonValue per coordinate on the game thread.
inline void Scene(UObject* Context, FRequestData, TArray<TSharedPtr<FJsonValue>>& Out)
{
    check(IsInGameThread());
    auto Result = MakeShared<FJsonObject>();
    Out.Add(MakeShared<FJsonValueObject>(Result));
    auto* World = IsValid(Context) ? Context->GetWorld() : nullptr;
    if (!IsValid(World) || !World->HasBegunPlay() || World->GetNetMode() == NM_Client) return;
    auto* Light = AFGLightweightBuildableSubsystem::Get(World);
    auto* Regular = AFGBuildableSubsystem::Get(World);
    if (!IsValid(Light) || !IsValid(Regular)) return;

    const double Start = FPlatformTime::Seconds();
    FString Rows;
    auto Json = TJsonWriterFactory<TCHAR, TCondensedJsonPrintPolicy<TCHAR>>::Create(&Rows);
    auto Vector = [&](const FVector& P) {
        Json->WriteValue(P.X); Json->WriteValue(P.Y); Json->WriteValue(P.Z);
    };
    auto Emit = [&](const FString& Id, UClass* Type, const FTransform& Transform,
                    const FFactoryCustomizationData& Paint, AFGBuildable* Actor) {
        if (!IsValid(Type) || Transform.ContainsNaN()) return;
        auto* Defaults = Cast<AFGBuildable>(Type->GetDefaultObject());
        if (!Defaults) return;
        FString Kind = TEXT("part");
        FVector Size = FVector::ZeroVector, Offset = FVector::ZeroVector;
        float Rise = 0, Rate = 0;
        USplineComponent* Spline = nullptr;
        AFGBuildableConveyorBase* Lift = nullptr;
        if (auto* Foundation = Cast<AFGBuildableFoundation>(Defaults))
        {
            Kind = TEXT("foundation");
            Size = FVector(Foundation->mDepth, Foundation->mWidth, Foundation->mHeight);
            Rise = Foundation->mElevation;
        }
        else if (auto* Wall = Cast<AFGBuildableWall>(Defaults))
        {
            Kind = TEXT("wall");
            Size = FVector(20, Wall->mWidth, Wall->mHeight);
            Offset.Z = Wall->mHeight / 2;
            Rise = Wall->mElevation;
        }
        else if (auto* Conveyor = Cast<AFGBuildableConveyorBase>(Actor))
        {
            Rate = Conveyor->GetSpeed() / 2;
            if (auto* Belt = Cast<AFGBuildableConveyorBelt>(Actor))
            {
                Kind = TEXT("belt");
                Spline = Belt->GetSplineComponent();
            }
            else { Kind = TEXT("lift"); Lift = Conveyor; }
        }
        else if (auto* Pipe = Cast<AFGBuildablePipeline>(Actor))
        {
            Kind = TEXT("pipe");
            Spline = Pipe->GetSplineComponent();
        }
        else
        {
            const FBox Box = (Actor ? Actor : Defaults)->GetCombinedClearanceBox();
            if (Box.IsValid) { Size = Box.GetSize(); Offset = Box.GetCenter(); }
        }
        Json->WriteArrayStart();
        Json->WriteValue(Id);
        Json->WriteValue(Type->GetName());
        Json->WriteValue(Kind);
        Vector(Transform.GetLocation());
        const FRotator Rotation = Transform.Rotator();
        Json->WriteValue(Rotation.Pitch); Json->WriteValue(Rotation.Yaw); Json->WriteValue(Rotation.Roll);
        Vector(Transform.GetScale3D());
        Vector(Size); Vector(Offset);
        Json->WriteValue(Rise);
        Json->WriteValue(GetNameSafe(Paint.MaterialDesc.Get()));
        Json->WriteValue(GetNameSafe(Paint.SwatchDesc.Get()));
        Json->WriteValue(GetNameSafe(Paint.OverrideColorData.PaintFinish.Get()));
        for (int32 I : {0, 3})
        {
            FString Color;
            if (Paint.Data.Num() >= 6)
                Color = FLinearColor(Paint.Data[I], Paint.Data[I+1], Paint.Data[I+2]).ToFColorSRGB().ToHex().Left(6);
            Json->WriteValue(Color);
        }
        Json->WriteValue(Rate);
        Json->WriteArrayStart();
        if (IsValid(Spline))
        {
            const float Length = Spline->GetSplineLength();
            const int32 Steps = FMath::Clamp(FMath::CeilToInt(Length / 75.f), 1, 512);
            for (int32 I = 0; I <= Steps; ++I)
                Vector(Spline->GetLocationAtDistanceAlongSpline(Length * I / Steps, ESplineCoordinateSpace::World));
        }
        else if (Lift && IsValid(Lift->GetConnection0()) && IsValid(Lift->GetConnection1()))
        {
            Vector(Lift->GetConnection0()->GetComponentLocation());
            Vector(Lift->GetConnection1()->GetComponentLocation());
        }
        Json->WriteArrayEnd();
        Json->WriteArrayEnd();
    };
    Json->WriteArrayStart();
    for (const auto& Pair : Light->GetAllLightweightBuildableInstances())
    {
        UClass* Type = Pair.Key.Get();
        if (!IsValid(Type)) continue;
        int32 Index = 0;
        for (const auto& Instance : Pair.Value)
        {
            if (Instance.IsValid())
                Emit(Type->GetName() + TEXT(":") + FString::FromInt(Index), Type, Instance.Transform, Instance.CustomizationData, nullptr);
            ++Index;
        }
    }
    for (auto* Actor : Regular->GetAllBuildablesRef())
        if (IsValid(Actor) && !Actor->IsActorBeingDestroyed() && !Actor->GetIsLightweightTemporary())
            Emit(Actor->GetName(), Actor->GetClass(), Actor->GetActorTransform(), Actor->GetCustomizationData_Native(), Actor);
    Json->WriteArrayEnd();
    Json->Close();
    Result->SetNumberField(TEXT("version"), 1);
    Result->SetStringField(TEXT("rows"), Rows);
    Result->SetNumberField(TEXT("scanMs"), (FPlatformTime::Seconds() - Start) * 1000);
}
}
