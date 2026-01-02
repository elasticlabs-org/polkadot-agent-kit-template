import { useState, FormEvent, useMemo } from "react";
import { PolkadotAgentKit } from "@polkadot-agent-kit/sdk";
import { AgentWrapper, AgentProvider } from "./agent/AgentWrapper";
import { getAllSupportedChains } from "@polkadot-agent-kit/common";


export type AgentFormValues = {
  llmProvider: AgentProvider;
  model: string;
  apiKey?: string;
  privateKey: string;
  keyType: "Sr25519" | "Ed25519" | "Ecdsa";
  chains: string[];
  systemPrompt?: string;
};

const AgentConnect = () => {
  const [llmProvider, setLlmProvider] = useState<AgentProvider>("ollama");
  const [model, setModel] = useState("llama3.2");
  const [apiKey, setApiKey] = useState("");
  const [privateKey, setPrivateKey] = useState("");
  const [keyType, setKeyType] = useState<"Sr25519" | "Ed25519" | "Ecdsa">("Sr25519");
  const [selectedChains, setSelectedChains] = useState<string[]>(["west"]);
  const [isConnected, setIsConnected] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [agentInstance, setAgentInstance] = useState<AgentWrapper | null>(null);

  const availableChains = useMemo(() => {
    const chains = getAllSupportedChains();
    return chains.map((chain: any) => chain.id || chain.name || String(chain));
  }, []);

  const modelSuggestions: Record<AgentProvider, string[]> = {
    openai: ["gpt-4"],
    ollama: ["qwen3:latest"],
    gemini: ["gemini-2.0-flash"],
  };

  const requiresApiKey = (provider: AgentProvider): boolean => {
    return provider === "openai" || provider === "gemini";
  };

  const handleChainToggle = (chain: string) => {
    setSelectedChains((prev) =>
      prev.includes(chain)
        ? prev.filter((c) => c !== chain)
        : [...prev, chain]
    );
  };

  const handleConnect = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setLoading(true);
    setError(null);

    try {
      // Step 1: Create PolkadotAgentKit instance
      console.log("Creating PolkadotAgentKit instance...");
      const agentKit = new PolkadotAgentKit({
        privateKey,
        keyType: keyType as any,
        chains: selectedChains as any,
      });

      // Step 2: Initialize the API
      console.log("Initializing blockchain APIs...");
      await agentKit.initializeApi();

      // Step 3: Create AgentWrapper with LLM configuration
      console.log("Setting up LLM agent...");
      const agent = new AgentWrapper(agentKit, {
        provider: llmProvider,
        model,
        apiKey: requiresApiKey(llmProvider) ? apiKey : undefined,
      });

      // Step 4: Initialize the agent with system prompt
      console.log("Initializing agent executor...");
      await agent.init();

      setAgentInstance(agent);
      setIsConnected(true);
      console.log("✅ Agent connected and ready!");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to connect agent");
      console.error("❌ Error connecting agent:", err);
    } finally {
      setLoading(false);
    }
  };

  const handleDisconnect = () => {
    setIsConnected(false);
    setAgentInstance(null);
    console.log("Agent disconnected");
  };

  return (
    <>
      {!isConnected ? (
        <form onSubmit={handleConnect} className="agent-form">
          <div className="form-section">
            <h3>LLM Configuration</h3>
            
            <label>
              LLM Provider
              <select
                value={llmProvider}
                onChange={(e) => {
                  const provider = e.target.value as AgentProvider;
                  setLlmProvider(provider);
                  setModel(modelSuggestions[provider][0]);
                }}
                required
              >
                <option value="ollama">Ollama (Local)</option>
                <option value="openai">OpenAI</option>
                <option value="gemini">Google Gemini</option>
              </select>
            </label>

            <label>
              Model
              <select
                value={model}
                onChange={(e) => setModel(e.target.value)}
                required
              >
                {modelSuggestions[llmProvider].map((m) => (
                  <option key={m} value={m}>
                    {m}
                  </option>
                ))}
              </select>
            </label>

            {requiresApiKey(llmProvider) && (
              <label>
                API Key
                <input
                  type="password"
                  value={apiKey}
                  onChange={(e) => setApiKey(e.target.value)}
                  placeholder={`Enter your ${llmProvider} API key`}
                  required
                />
              </label>
            )}
          </div>

          <div className="form-section">
            <h3>Blockchain Configuration</h3>

            <label>
              Key Type
              <select
                value={keyType}
                onChange={(e) => setKeyType(e.target.value as "Sr25519" | "Ed25519" | "Ecdsa")}
                required
              >
                <option value="Sr25519">Sr25519</option>
                <option value="Ed25519">Ed25519</option>
                <option value="Ecdsa">Ecdsa</option>
              </select>
            </label>

            <label>
              Private Key
              <input
                type="password"
                value={privateKey}
                onChange={(e) => setPrivateKey(e.target.value)}
                placeholder="Enter your private key"
                required
              />
            </label>

            <div className="chains-selection">
              <label>Chains (select at least one)</label>
              <div className="chains-checkboxes">
                {availableChains.map((chain) => (
                  <label key={chain} className="chain-checkbox">
                    <input
                      type="checkbox"
                      checked={selectedChains.includes(chain)}
                      onChange={() => handleChainToggle(chain)}
                    />
                    {chain}
                  </label>
                ))}
              </div>
            </div>
          </div>

          {error && <div className="error-message">{error}</div>}

          <button type="submit" disabled={loading || selectedChains.length === 0}>
            {loading ? "Connecting..." : "Connect Agent"}
          </button>
        </form>
      ) : (
        <div className="agent-connected">
          <div className="success-message">
            ✅ Agent connected and ready!
          </div>
          <div className="agent-info">
            <div className="info-section">
              <h4>🤖 LLM Configuration</h4>
              <p><strong>Provider:</strong> {llmProvider}</p>
              <p><strong>Model:</strong> {model}</p>
              <p><strong>Status:</strong> {agentInstance?.isReady() ? "Ready" : "Initializing..."}</p>
            </div>
            <div className="info-section">
              <h4>🔐 Blockchain Configuration</h4>
              <p><strong>Key Type:</strong> {keyType}</p>
              <p><strong>Chains:</strong> {selectedChains.join(", ")}</p>
            </div>
          </div>
          <button onClick={handleDisconnect} className="disconnect-button">
            Disconnect Agent
          </button>
        </div>
      )}
    </>
  );
};

export default AgentConnect;

