#include "Modules/ModuleManager.h"
#include "Engine/World.h"
#include "FicsitRemoteMonitoring.h"
#include "PioneerGridLiveLink.h"

namespace PioneerGrid
{
class FLiveLinkModule final : public IModuleInterface
{
    TMap<TWeakObjectPtr<UWorld>, FDelegateHandle> Handlers;

    static void Register(AActor* Actor)
    {
        auto* FRM = Cast<AFicsitRemoteMonitoring>(Actor);
        if (!FRM || FRM->GetWorld()->GetNetMode() == NM_Client) return;
        // Register before FRM starts its HTTP worker in BeginPlay. Its registry
        // is an array read by that worker, so don't append after startup.
        for (const auto& Entry : FRM->APIEndpoints)
            if (Entry.APIName == TEXT("getPioneerGridScene") || Entry.APIName == TEXT("getPioneerGridBuildings"))
                return;
        FRM->RegisterEndpoint(FAPIEndpoint(TEXT("GET"), TEXT("getPioneerGridBuildings"), &Buildings)
            .RequiresAuthentication().RequiresGameThread().UseFirstObject());
        FRM->RegisterEndpoint(FAPIEndpoint(TEXT("GET"), TEXT("getPioneerGridScene"), &Scene)
            .RequiresAuthentication().RequiresGameThread().UseFirstObject());
        UE_LOG(LogTemp, Display, TEXT("PioneerGrid LiveLink: registered two endpoints on FRM"));
    }

    void StartWorld(UWorld* World, const UWorld::InitializationValues)
    {
        if (World->IsGameWorld() && !Handlers.Contains(World))
            Handlers.Add(World, World->AddOnActorPreSpawnInitialization(
                FOnActorSpawned::FDelegate::CreateStatic(&Register)));
    }

    void EndWorld(UWorld* World)
    {
        FDelegateHandle Handle;
        if (Handlers.RemoveAndCopyValue(World, Handle))
            World->RemoveOnActorPreSpawnInitialization(Handle);
    }

public:
    bool SupportsDynamicReloading() override { return false; }
    void StartupModule() override
    {
        FWorldDelegates::OnPreWorldInitialization.AddRaw(this, &FLiveLinkModule::StartWorld);
        FWorldDelegates::OnPreWorldFinishDestroy.AddRaw(this, &FLiveLinkModule::EndWorld);
    }
    void ShutdownModule() override
    {
        FWorldDelegates::OnPreWorldInitialization.RemoveAll(this);
        FWorldDelegates::OnPreWorldFinishDestroy.RemoveAll(this);
        for (const auto& Pair : Handlers)
            if (auto* World = Pair.Key.Get()) World->RemoveOnActorPreSpawnInitialization(Pair.Value);
        Handlers.Empty();
    }
};
}
IMPLEMENT_MODULE(PioneerGrid::FLiveLinkModule, PioneerGridLiveLink)
