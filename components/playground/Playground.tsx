'use client';

import '@xyflow/react/dist/style.css';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Background,
  Controls,
  ReactFlow,
  ReactFlowProvider,
  addEdge,
  useEdgesState,
  useNodesState,
  type Connection,
  type Edge,
} from '@xyflow/react';
import { Pause, Play, RotateCcw, StepForward, Trash2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Circuit } from '@/lib/sim/circuit';
import { PARTS, PART_TYPES } from '@/lib/sim/parts';
import type { Level, PartType } from '@/lib/sim/types';
import PartNode, { type PartNodeType } from './PartNode';
import { PlaygroundContext } from './PlaygroundContext';
import { PRESETS, toNetlist } from './presets';
import GateSymbol from './GateSymbol';
import TruthTablePanel from './TruthTablePanel';

const STORAGE_KEY = 'playground-circuit';
const nodeTypes = { part: PartNode };
const SPEEDS = [1, 2, 5, 10, 50];

function PlaygroundInner() {
  const [nodes, setNodes, onNodesChange] = useNodesState<PartNodeType>([]);
  const [edges, setEdges, onEdgesChange] = useEdgesState<Edge>([]);
  const [levels, setLevels] = useState<Record<string, Level>>({});
  const [running, setRunning] = useState(false);
  const [hz, setHz] = useState(2);
  const [error, setError] = useState<string | null>(null);
  const [unstable, setUnstable] = useState(false);
  const [loaded, setLoaded] = useState(false);
  const [presetInfo, setPresetInfo] = useState<string | null>(null);
  const circuitRef = useRef<Circuit | null>(null);
  const nodesRef = useRef(nodes);
  const edgesRef = useRef(edges);
  nodesRef.current = nodes;
  edgesRef.current = edges;

  // Restore the saved circuit, or start from the first example.
  useEffect(() => {
    let restored = false;
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const saved = JSON.parse(raw) as { nodes: PartNodeType[]; edges: Edge[] };
        setNodes(saved.nodes);
        setEdges(saved.edges);
        restored = true;
      }
    } catch {
      /* ignore corrupt saved data */
    }
    if (!restored) {
      setNodes(PRESETS[0].nodes);
      setEdges(PRESETS[0].edges);
    }
    setLoaded(true);
  }, [setNodes, setEdges]);

  // Autosave.
  useEffect(() => {
    if (!loaded) return;
    localStorage.setItem(STORAGE_KEY, JSON.stringify({ nodes, edges }));
  }, [nodes, edges, loaded]);

  // Rebuild the simulation only when the wiring changes, not when a switch flips.
  const structureKey = useMemo(
    () =>
      JSON.stringify([
        nodes.map((n) => [n.id, n.data.partType]),
        edges.map((e) => [e.source, e.sourceHandle, e.target, e.targetHandle]),
      ]),
    [nodes, edges],
  );

  const refreshLevels = useCallback(() => {
    const circuit = circuitRef.current;
    if (!circuit) return;
    setLevels(circuit.levels());
    setUnstable(circuit.unstable);
  }, []);

  const rebuild = useCallback(() => {
    try {
      circuitRef.current = new Circuit(toNetlist(nodesRef.current, edgesRef.current));
      setError(null);
      refreshLevels();
    } catch (err) {
      circuitRef.current = null;
      setLevels({});
      setError(err instanceof Error ? err.message : String(err));
    }
  }, [refreshLevels]);

  useEffect(() => {
    rebuild();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [structureKey]);

  // Clock driver: each interval is half a period.
  useEffect(() => {
    if (!running) return;
    const timer = setInterval(() => {
      circuitRef.current?.toggleClocks();
      refreshLevels();
    }, 500 / hz);
    return () => clearInterval(timer);
  }, [running, hz, refreshLevels]);

  const toggleSwitch = useCallback(
    (id: string) => {
      const node = nodesRef.current.find((n) => n.id === id);
      if (!node) return;
      const next: Level = node.data.value === 1 ? 0 : 1;
      setNodes((all) =>
        all.map((n) => (n.id === id ? { ...n, data: { ...n.data, value: next } } : n)),
      );
      circuitRef.current?.setSwitch(id, next === 1);
      refreshLevels();
    },
    [setNodes, refreshLevels],
  );

  // Depends on `levels` so node components re-render whenever the circuit changes.
  const inputLevel = useCallback(
    (id: string, pin: string): Level => circuitRef.current?.getInput(id, pin) ?? 0,
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [levels],
  );

  const isValidConnection = useCallback(
    (conn: Connection | Edge) =>
      conn.source !== conn.target &&
      !edgesRef.current.some(
        (e) => e.target === conn.target && e.targetHandle === conn.targetHandle,
      ),
    [],
  );

  const onConnect = useCallback(
    (conn: Connection) => setEdges((eds) => addEdge(conn, eds)),
    [setEdges],
  );

  const addPart = (type: PartType) => {
    const id = `${type.toLowerCase()}-${Date.now().toString(36)}`;
    const offset = (nodesRef.current.length % 10) * 16;
    setNodes((all) => [
      ...all,
      {
        id,
        type: 'part',
        position: { x: 60 + offset, y: 60 + offset },
        data: { partType: type, ...(type === 'SWITCH' ? { value: 0 as Level } : {}) },
      },
    ]);
  };

  const styledEdges = useMemo(
    () =>
      edges.map((e) => {
        const high = levels[`${e.source}.${e.sourceHandle}`] === 1;
        return {
          ...e,
          animated: high,
          style: { stroke: high ? '#22c55e' : '#888', strokeWidth: high ? 2.5 : 1.5 },
        };
      }),
    [edges, levels],
  );

  const resetState = () => {
    setRunning(false);
    rebuild();
  };

  const loadPreset = (index: number) => {
    setRunning(false);
    setNodes(PRESETS[index].nodes);
    setEdges(PRESETS[index].edges);
    setPresetInfo(`${PRESETS[index].name}: ${PRESETS[index].description}`);
  };

  const clearAll = () => {
    setRunning(false);
    setNodes([]);
    setEdges([]);
    setPresetInfo(null);
  };

  const selectedNode =
    nodes.find((n) => n.selected) ??
    nodes.find(
      (n) =>
        n.data.partType !== 'SWITCH' && n.data.partType !== 'LED' && n.data.partType !== 'CLOCK',
    ) ??
    null;
  const selectedInputs = selectedNode
    ? PARTS[selectedNode.data.partType].inputs.map((pin) =>
        String(inputLevel(selectedNode.id, pin)),
      )
    : [];

  const ctx = useMemo(
    () => ({ levels, inputLevel, toggleSwitch }),
    [levels, inputLevel, toggleSwitch],
  );

  return (
    <PlaygroundContext.Provider value={ctx}>
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 space-y-6">
          <div className="flex flex-wrap items-center gap-2">
            <Button
              size="sm"
              onClick={() => setRunning((r) => !r)}
              disabled={!!error}
              aria-label={running ? 'Pause clock' : 'Run clock'}
            >
              {running ? (
                <Pause className="w-4 h-4 sm:mr-2" />
              ) : (
                <Play className="w-4 h-4 sm:mr-2" />
              )}
              <span className="hidden sm:inline">{running ? 'Pause' : 'Run clock'}</span>
            </Button>
            <Button
              size="sm"
              variant="outline"
              disabled={running || !!error}
              onClick={() => {
                circuitRef.current?.toggleClocks();
                refreshLevels();
              }}
              title="Flip the clock once (half period)"
              aria-label="Step clock"
            >
              <StepForward className="w-4 h-4 sm:mr-2" />
              <span className="hidden sm:inline">Step</span>
            </Button>
            <label className="flex items-center gap-2 text-sm">
              <span className="sr-only">Clock speed</span>
              <select
                className="h-9 rounded-md border border-input bg-background px-2 text-sm"
                value={hz}
                onChange={(e) => setHz(Number(e.target.value))}
              >
                {SPEEDS.map((s) => (
                  <option key={s} value={s}>
                    {s} Hz
                  </option>
                ))}
              </select>
            </label>
            <Button
              size="sm"
              variant="outline"
              onClick={resetState}
              aria-label="Reset state"
              title="Reset state"
            >
              <RotateCcw className="w-4 h-4 sm:mr-2" />
              <span className="hidden sm:inline">Reset state</span>
            </Button>
            <div className="ml-auto flex items-center gap-2">
              <label className="flex items-center gap-2 text-sm">
                <span className="sr-only xl:not-sr-only">Example</span>
                <select
                  className="h-9 w-32 sm:w-48 rounded-md border border-input bg-background px-2 text-sm"
                  value=""
                  onChange={(e) => e.target.value !== '' && loadPreset(Number(e.target.value))}
                >
                  <option value="">Load…</option>
                  {PRESETS.map((p, i) => (
                    <option key={p.name} value={i}>
                      {p.name}
                    </option>
                  ))}
                </select>
              </label>
              <Button
                size="sm"
                variant="outline"
                onClick={clearAll}
                aria-label="Clear canvas"
                title="Clear canvas"
              >
                <Trash2 className="w-4 h-4 sm:mr-2" />
                <span className="hidden sm:inline">Clear</span>
              </Button>
            </div>
            {error && <span className="text-sm text-destructive">{error}</span>}
            {unstable && !error && (
              <span className="text-sm text-destructive">
                Circuit does not settle (feedback loop oscillates).
              </span>
            )}
          </div>
          <Card className="flex h-[calc(100vh-15rem)] min-h-[480px] flex-col overflow-hidden border-2">
            <div className="px-4 py-2 border-b bg-muted/30">
              <h3 className="font-semibold text-sm">Circuit</h3>
            </div>
            {presetInfo && (
              <div className="flex items-start justify-between gap-2 border-b px-4 py-2 text-sm text-muted-foreground">
                <span>{presetInfo}</span>
                <button
                  type="button"
                  className="shrink-0 hover:text-foreground"
                  onClick={() => setPresetInfo(null)}
                  aria-label="Dismiss example description"
                >
                  ✕
                </button>
              </div>
            )}
            <div className="flex flex-1 min-h-0">
              <aside className="w-14 sm:w-44 shrink-0 border-r p-2 sm:p-3 overflow-y-auto">
                <div className="hidden sm:block text-xs text-muted-foreground mb-2">
                  Click to add
                </div>
                <div className="flex flex-col gap-1">
                  {PART_TYPES.map((type) => (
                    <Button
                      key={type}
                      size="sm"
                      variant="outline"
                      className="justify-center px-0 sm:justify-start sm:px-3"
                      onClick={() => addPart(type)}
                      title={`Add ${PARTS[type].label}`}
                      aria-label={`Add ${PARTS[type].label}`}
                    >
                      <GateSymbol type={type} className="h-5 w-7 shrink-0 sm:mr-2" />
                      <span className="hidden sm:inline">{PARTS[type].label}</span>
                    </Button>
                  ))}
                </div>
                <p className="hidden sm:block text-xs text-muted-foreground mt-3">
                  Drag from an output (right) to an input (left). Select a part or wire and press
                  Delete to remove it.
                </p>
              </aside>
              <div className="flex-1 min-w-0">
                <ReactFlow
                  nodes={nodes}
                  edges={styledEdges}
                  nodeTypes={nodeTypes}
                  onNodesChange={onNodesChange}
                  onEdgesChange={onEdgesChange}
                  onConnect={onConnect}
                  isValidConnection={isValidConnection}
                  fitView
                  deleteKeyCode={['Backspace', 'Delete']}
                >
                  <Background />
                  <Controls />
                </ReactFlow>
              </div>
            </div>
          </Card>
        </div>
        <div className="space-y-6">
          <Card className="border-2">
            <div className="p-4">
              <h3 className="font-semibold text-sm mb-3">
                {nodes.some((n) => n.selected) ? 'Selected part' : 'Truth table'}
              </h3>
              <TruthTablePanel
                partType={selectedNode ? selectedNode.data.partType : null}
                currentInputs={selectedInputs}
              />
            </div>
          </Card>
        </div>
      </div>
    </PlaygroundContext.Provider>
  );
}

export default function Playground() {
  return (
    <ReactFlowProvider>
      <PlaygroundInner />
    </ReactFlowProvider>
  );
}
