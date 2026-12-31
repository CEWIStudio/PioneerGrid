using UnrealBuildTool;

public class PioneerGridLiveLink : ModuleRules
{
    public PioneerGridLiveLink(ReadOnlyTargetRules Target) : base(Target)
    {
        PCHUsage = PCHUsageMode.UseExplicitOrSharedPCHs;
        CppStandard = CppStandardVersion.Cpp20;
        bEnableExceptions = true;
        PrivateDependencyModuleNames.AddRange(new[] {
            "Core", "CoreUObject", "Engine", "Json", "FactoryGame", "SML", "FicsitRemoteMonitoring"
        });
    }
}
