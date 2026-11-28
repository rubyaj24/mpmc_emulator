'use client';

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import Script from 'next/script';

import { useSimulatorStore } from '@/lib/store';
import { CodeEditor } from '@/components/CodeEditor';
import { RegistersDisplay } from '@/components/RegistersDisplay';
import { MemoryDisplay } from '@/components/MemoryDisplay';
import { IOPorts } from '@/components/IOPorts';
import { Console } from '@/components/Console';
import { KeyboardHandler } from '@/components/KeyboardHandler';
import { KeyboardHelpModal } from '@/components/KeyboardHelpModal';
import MemoryEditModal from '@/components/MemoryEditModal';
import { MnemonicsModal } from '@/components/MnemonicsModal';
import { ExternalMemoryLoadModal } from '@/components/ExternalMemoryLoadModal';
import { WelcomeModal } from '@/components/WelcomeModal';
import { HelpSidebar } from '@/components/HelpSidebar';
import { DisassemblyPanel } from '@/components/DisassemblyPanel';
import { Button } from '@/components/ui/button';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import {
  Play,
  SkipForward,
  RotateCcw,
  Terminal,
  Keyboard,
  Cpu,
  Save,
  FolderOpen,
} from 'lucide-react';
import HeaderDrawer from '@/components/HeaderDrawer';
import SiteHeader from '@/components/SiteHeader';
import SiteFooter from '@/components/SiteFooter';
import ConvertDialog, { type ConvertPreview } from '@/components/convert/ConvertDialog';
import ConvertMenu from '@/components/convert/ConvertMenu';
import {
  CIRCUIT_KEY,
  CODE_8051_KEY,
  SNAPSHOT_CIRCUIT_KEY,
  SNAPSHOT_CODE_KEY,
  applyPins,
  nodesToPlaced,
  placedToNodes,
  readJson,
  summarize,
  type SavedCircuit,
} from '@/components/convert/bridge';
import { asmToCircuit } from '@/lib/convert/asmToCircuit';
import { circuitToAsm } from '@/lib/convert/circuitToAsm';

declare global {
  interface Window { chatbase?: string }
}

export default function Home() {
  const {
    processorType,
    setProcessorType,
    runProgram,
    stepInstruction,
    resetSimulator,
    setConsoleOpen,
    consoleOpen,
    isRunning,
    code,
    setCode,
  } = useSimulatorStore();

  const [helpOpen, setHelpOpen] = useState(false);
  const [mnemonicsOpen, setMnemonicsOpen] = useState(false);
  const [memoryOpen, setMemoryOpen] = useState(false);
  const [externalMemoryOpen, setExternalMemoryOpen] = useState(false);
  const [welcomeOpen, setWelcomeOpen] = useState(false);
  const [isMobile, setIsMobile] = useState(false);
  const [convertPreview, setConvertPreview] = useState<ConvertPreview | null>(null);
  const [hasCodeSnapshot, setHasCodeSnapshot] = useState(false);
  const router = useRouter();

  useEffect(() => {
    setHasCodeSnapshot(!!localStorage.getItem(SNAPSHOT_CODE_KEY));
  }, []);

  /** Put code into the 8051 editor, switching processor if needed. */
  const loadCode8051 = (newCode: string) => {
    localStorage.setItem(CODE_8051_KEY, newCode);
    if (processorType !== '8051') setProcessorType('8051');
    setCode(newCode);
  };

  const convertToPlayground = () => {
    const title = 'Convert code to gates';
    if (processorType !== '8051') {
      setConvertPreview({
        title,
        description: 'Only 8051 bit code can become gates.',
        errors: [{ message: 'Select Intel 8051 and write bit code such as MOV C, P1.0 / ANL C, P1.1 / MOV P2.0, C.' }],
        notes: [],
        confirmLabel: '',
      });
      return;
    }
    const r = asmToCircuit(code);
    const s = r.result && summarize(r.result);
    setConvertPreview({
      title,
      description: 'This replaces the circuit in the Playground and opens it.',
      errors: r.errors,
      notes: r.notes,
      preview: s && (
        <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1">
          <dt className="text-muted-foreground">Inputs (switches)</dt>
          <dd className="font-mono">{s.inputs.join(', ') || 'none'}</dd>
          <dt className="text-muted-foreground">Gates</dt>
          <dd className="font-mono">{s.gates}</dd>
          <dt className="text-muted-foreground">Outputs (LEDs)</dt>
          <dd className="font-mono">{s.outputs.join(', ')}</dd>
        </dl>
      ),
      confirmLabel: 'Replace circuit and open Playground',
      onConfirm: () => {
        const saved = JSON.stringify(placedToNodes(r.result!));
        localStorage.setItem(CIRCUIT_KEY, saved);
        localStorage.setItem(SNAPSHOT_CIRCUIT_KEY, saved);
        router.push('/playground');
      },
    });
  };

  const convertFromPlayground = () => {
    const saved = readJson<SavedCircuit>(CIRCUIT_KEY);
    const title = 'Convert Playground circuit to code';
    if (!saved || saved.nodes.length === 0) {
      setConvertPreview({
        title,
        description: 'The Playground is empty.',
        errors: [{ message: 'Build a circuit with switches, gates and LEDs in the Playground first.' }],
        notes: [],
        confirmLabel: '',
      });
      return;
    }
    const r = circuitToAsm(nodesToPlaced(saved));
    setConvertPreview({
      title,
      description:
        processorType === '8051'
          ? 'This replaces the code in the editor.'
          : 'This switches the processor to Intel 8051 and replaces its code.',
      errors: r.errors,
      notes: r.notes,
      preview: r.result && <pre className="font-mono text-xs">{r.result.code}</pre>,
      confirmLabel: 'Replace code',
      onConfirm: () => {
        const { code: newCode, pins } = r.result!;
        localStorage.setItem(CIRCUIT_KEY, JSON.stringify(applyPins(saved, pins)));
        localStorage.setItem(SNAPSHOT_CODE_KEY, newCode);
        setHasCodeSnapshot(true);
        loadCode8051(newCode);
      },
    });
  };

  const revertCode = () => {
    const snapshot = localStorage.getItem(SNAPSHOT_CODE_KEY);
    if (!snapshot) return;
    setConvertPreview({
      title: 'Go back to the converted code',
      description: 'This replaces the 8051 code with the result of the last conversion, undoing your edits since then.',
      errors: [],
      notes: [],
      confirmLabel: 'Replace code',
      onConfirm: () => loadCode8051(snapshot),
    });
  };

  useEffect(() => {
    // Show welcome modal on first visit
    const hasVisited = localStorage.getItem('has-visited');
    if (!hasVisited) {
      setWelcomeOpen(true);
      localStorage.setItem('has-visited', 'true');
    }
  }, []);

  useEffect(() => {
    const savedCode = localStorage.getItem(`code-${processorType}`);
    if (savedCode) {
      setCode(savedCode);
    }
  }, [processorType, setCode]);

  useEffect(() => {
    localStorage.setItem(`code-${processorType}`, code);
  }, [code, processorType]);

  useEffect(() => {
    // initialize and listen for window size changes
    handleMobile();
    window.addEventListener('resize', handleMobile);
    return () => window.removeEventListener('resize', handleMobile);
  }, []);

  const handleSaveCode = () => {
    const blob = new Blob([code], { type: 'text/plain' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `program-${processorType}.asm`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleMobile = () => {
    if (window.innerWidth <= 768) {
      setIsMobile(true);
    } else {
      setIsMobile(false);
    }
  }

  const handleLoadCode = () => {
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = '.asm,.txt';
    input.onchange = (e) => {
      const file = (e.target as HTMLInputElement).files?.[0];
      if (file) {
        const reader = new FileReader();
        reader.onload = (e) => {
          const content = e.target?.result as string;
          setCode(content);
        };
        reader.readAsText(file);
      }
    };
    input.click();
  };

  const [githubOpen, setGithubOpen] = useState(false);

  const handleOpenGithub = () => {
    setGithubOpen(true);
    // Open GitHub in new tab
    window.open('https://github.com/rubyaj24/mpmc_emulator', '_blank');
  };

  return (
    <>
      <Script id="chatbase-inline" strategy="afterInteractive">
{`(function(){if(!window.chatbase||window.chatbase("getState")!=="initialized"){window.chatbase=(...args)=>{if(!window.chatbase.q){window.chatbase.q=[]}window.chatbase.q.push(args)};window.chatbase=new Proxy(window.chatbase,{get(target,prop){if(prop==="q"){return target.q}return(...args)=>target[prop](...args)}})}const onLoad=function(){const s=document.createElement("script");s.src="https://www.chatbase.co/embed.min.js";s.id="fNGYLp9wP56VHZldW8GSa";s.domain="www.chatbase.co";document.body.appendChild(s)};if(document.readyState==="complete"){onLoad()}else{window.addEventListener("load",onLoad)}})();`}
      </Script>

      <KeyboardHandler onShowHelp={() => setHelpOpen(true)} onOpenMemory={() => setMemoryOpen(true)} />
      <KeyboardHelpModal open={helpOpen} onOpenChange={setHelpOpen} />
      <MnemonicsModal open={mnemonicsOpen} onOpenChange={setMnemonicsOpen} />
      <MemoryEditModal open={memoryOpen} onOpenChange={setMemoryOpen} />
      <ExternalMemoryLoadModal open={externalMemoryOpen} onOpenChange={setExternalMemoryOpen} />
      <WelcomeModal open={welcomeOpen} onOpenChange={setWelcomeOpen} />
      <HelpSidebar onOpenWelcome={() => setWelcomeOpen(true)} />
      <ConvertDialog preview={convertPreview} onClose={() => setConvertPreview(null)} />

      <div className="min-h-screen flex flex-col bg-gradient-to-br from-slate-50 to-slate-100 dark:from-slate-950 dark:to-slate-900">
        <SiteHeader
          title={
            isMobile
              ? processorType === '8086'
                ? 'MP Simulator'
                : 'MC Simulator'
              : processorType === '8086'
              ? 'Microprocessor Simulator'
              : 'Microcontroller Simulator'
          }
          subtitle={
            isMobile
              ? processorType === '8086'
                ? 'Intel 8086 Emulator'
                : 'Intel 8051 Emulator'
              : 'Educational'
          }
          actions={
            <>
              <Select
                value={processorType}
                onValueChange={(value: '8086' | '8051') => setProcessorType(value)}
              >
                <SelectTrigger className="w-32">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="8086">Intel 8086</SelectItem>
                  <SelectItem value="8051">Intel 8051</SelectItem>
                </SelectContent>
              </Select>
              <HeaderDrawer
                onOpenHelp={() => setHelpOpen(true)}
                onOpenMnemonics={() => setMnemonicsOpen(true)}
                onOpenGithub={() => handleOpenGithub()}
              />
            </>
          }
        />

        <main className="container mx-auto px-4 py-6 flex-1">
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
              <div className="lg:col-span-2 space-y-6">
              <div className="flex gap-2 flex-nowrap sm:flex-wrap overflow-x-auto">
                <Button onClick={runProgram} disabled={isRunning} size="sm">
                  <Play className="w-4 h-4 mr-2" />
                  <span className="hidden sm:inline">Run (R)</span>
                </Button>
                <Button onClick={stepInstruction} disabled={isRunning} size="sm" variant="outline">
                  <SkipForward className="w-4 h-4 mr-2" />
                  <span className="hidden sm:inline">Step (S)</span>
                </Button>
                <Button onClick={resetSimulator} size="sm" variant="outline">
                  <RotateCcw className="w-4 h-4 mr-2" />
                  <span className="hidden sm:inline">Reset (X)</span>
                </Button>
                <Button
                  onClick={() => setConsoleOpen(!consoleOpen)}
                  size="sm"
                  variant="outline"
                  title="Show or hide console output"
                  aria-label="Show or hide console output"
                >
                  <Terminal className="w-4 h-4 2xl:mr-2" />
                  <span className="hidden 2xl:inline">Console</span>
                </Button>
                <div className="ml-auto flex gap-2">
                  <ConvertMenu
                    items={[
                      { label: 'Convert code to gates (opens Playground)', onSelect: convertToPlayground },
                      { label: 'Convert Playground circuit to code', onSelect: convertFromPlayground },
                      {
                        label: 'Go back to the converted code',
                        onSelect: revertCode,
                        disabled: !hasCodeSnapshot,
                        separated: true,
                      },
                    ]}
                  />
                  <Button onClick={() => setMemoryOpen(true)} size="sm" variant="outline">
                    <span className="sr-only">Memory</span>
                    <span className="inline sm:hidden">M</span>
                    <span className="hidden sm:inline">Memory</span>
                  </Button>
                  {processorType === '8051' && (
                    <Button onClick={() => setExternalMemoryOpen(true)} size="sm" variant="outline" title="Load external memory for testing">
                      <span className="sr-only">Load Ext Memory</span>
                      <span className="text-xs">Ext Mem</span>
                    </Button>
                  )}
                  <Button onClick={handleSaveCode} size="sm" variant="outline" title="Save code to a file" aria-label="Save code to a file">
                    <Save className="w-4 h-4 2xl:mr-2" />
                    <span className="hidden 2xl:inline">Save</span>
                  </Button>
                  <Button onClick={handleLoadCode} size="sm" variant="outline" title="Load code from a file" aria-label="Load code from a file">
                    <FolderOpen className="w-4 h-4 2xl:mr-2" />
                    <span className="hidden 2xl:inline">Load</span>
                  </Button>
                </div>
              </div>

              <div className="h-[500px]">
                <CodeEditor />
              </div>

              <DisassemblyPanel />

              {consoleOpen && <Console />}
            </div>

            <div className="space-y-6">
              <RegistersDisplay />
              <MemoryDisplay />
              {processorType === '8051' && <IOPorts />}
            </div>
          </div>
        </main>

        <SiteFooter>
          <p className="mt-1">
            Press <kbd className="px-2 py-0.5 bg-muted rounded text-xs font-mono">?</kbd> for
            keyboard shortcuts
          </p>
        </SiteFooter>
      </div>
    </>
  );
}
