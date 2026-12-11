import { useState } from "react"
import { Loader2 } from "lucide-react"
import {
  chatModeFromFlags,
  chatModeToFlags,
  UI_PROVIDERS,
  type AgentProvider,
  type ChatMode,
} from "../../../shared/types"
import { AuthCard } from "../../components/auth/AuthCard"
import { ChatPreferenceControls } from "../../components/chat-ui/ChatPreferenceControls"
import { PROVIDER_ICONS } from "../../components/provider-icons"
import { applyModelToComposerState } from "../../lib/composer"
import { useChatPreferencesStore, type ComposerState } from "../../stores/chatPreferencesStore"
import { useProviderAuthStore } from "../../stores/providerAuthStore"
import type { KannaState } from "../useKannaState"
import {
  SettingsErrorBanner,
  SettingsGroup,
  SettingsGroups,
  SettingsRow,
} from "./shared"
import { SETTINGS_ROWS } from "./registry"

function ProviderLogo({ provider }: { provider: AgentProvider }) {
  const Icon = PROVIDER_ICONS[provider]
  return <Icon className="h-4 w-4 shrink-0" />
}

export function ProvidersSection({
  state,
}: {
  state: Pick<
    KannaState,
    | "socket"
    | "availableProviders"
    | "handleWriteAppSettings"
  >
}) {
  const handleWriteAppSettings = state.handleWriteAppSettings

  const providerAuthSnapshot = useProviderAuthStore((store) => store.snapshot)
  const providerDefaults = useChatPreferencesStore((store) => store.providerDefaults)
  const setProviderDefaultModel = useChatPreferencesStore((store) => store.setProviderDefaultModel)
  const setProviderDefaultModelOptions = useChatPreferencesStore((store) => store.setProviderDefaultModelOptions)
  const setProviderDefaultMode = useChatPreferencesStore((store) => store.setProviderDefaultMode)

  const [providersError, setProvidersError] = useState<string | null>(null)

  function handleProviderDefaultModelChange(provider: AgentProvider, model: string) {
    // The step the chat composer takes when a model is picked: options that
    // depend on the model are checked against the live catalog entry, so a
    // Codex effort the new model does not offer moves to one it does. The
    // store's own normalizer knows only the static list, which has no row for
    // a model the account gained at runtime.
    const next = applyModelToComposerState(
      { provider, ...providerDefaults[provider] } as ComposerState,
      model,
      state.availableProviders.find((entry) => entry.id === provider),
    )
    setProviderDefaultModel(provider, next.model)
    setProviderDefaultModelOptions(provider, next.modelOptions)
    void handleWriteAppSettings({
      providerDefaults: { [provider]: { model: next.model, modelOptions: next.modelOptions } },
    }).catch((error) => {
      setProvidersError(error instanceof Error ? error.message : "Unable to save provider settings.")
    })
  }

  function handleProviderDefaultModelOptionsChange(
    provider: AgentProvider,
    modelOptions: Partial<typeof providerDefaults[typeof provider]["modelOptions"]>
  ) {
    setProviderDefaultModelOptions(provider, modelOptions)
    void handleWriteAppSettings({ providerDefaults: { [provider]: { modelOptions } } }).catch((error) => {
      setProvidersError(error instanceof Error ? error.message : "Unable to save provider settings.")
    })
  }

  function handleProviderDefaultModeChange(provider: AgentProvider, mode: ChatMode) {
    setProviderDefaultMode(provider, mode)
    const flags = chatModeToFlags(mode, providerDefaults[provider].autoPlan)
    void handleWriteAppSettings({ providerDefaults: { [provider]: flags } }).catch((error) => {
      setProvidersError(error instanceof Error ? error.message : "Unable to save provider settings.")
    })
  }

  return (
    <>
      {providersError ? <SettingsErrorBanner message={providersError} /> : null}
      <SettingsGroups>
        <SettingsGroup title="Accounts">
          {providerAuthSnapshot ? (
            providerAuthSnapshot.services
              .filter((service) => UI_PROVIDERS.includes(service.service as AgentProvider))
              .map((service) => (
                // One surface for every account: each card drops its own
                // box and becomes a row of the group's card, with its actions
                // drawn as text like every other row's.
                <AuthCard
                  key={service.service}
                  row
                  textActions
                  service={service}
                  socket={state.socket}
                />
              ))
          ) : (
            <div className="flex items-center gap-3 px-4 py-3 text-sm text-muted-foreground">
              <Loader2 className="h-4 w-4 shrink-0 animate-spin" />
              Checking provider sign-in status…
            </div>
          )}
        </SettingsGroup>
        <SettingsGroup title="Defaults">

          <SettingsRow def={SETTINGS_ROWS.claudeDefaults} description={null} icon={<ProviderLogo provider="claude" />} wideControl>
            <ChatPreferenceControls
              availableProviders={state.availableProviders}
              selectedProvider="claude"
              showProviderPicker={false}
              providerLocked
              model={providerDefaults.claude.model}
              modelOptions={providerDefaults.claude.modelOptions}
              onModelChange={(_, model) => {
                handleProviderDefaultModelChange("claude", model)
              }}
              onModelOptionChange={(change) => {
                if (change.type === "claudeReasoningEffort") {
                  handleProviderDefaultModelOptionsChange("claude", { reasoningEffort: change.effort })
                } else if (change.type === "fastMode") {
                  handleProviderDefaultModelOptionsChange("claude", { fastMode: change.fastMode })
                }
              }}
              mode={chatModeFromFlags(providerDefaults.claude.planMode, providerDefaults.claude.autoPlan)}
              onModeChange={(mode) => handleProviderDefaultModeChange("claude", mode)}
              includeMode
              className="justify-start flex-wrap"
            />
          </SettingsRow>

        </SettingsGroup>

      </SettingsGroups>
    </>
  )
}
