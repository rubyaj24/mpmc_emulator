import type { Metadata } from 'next';
import Image, { type StaticImageData } from 'next/image';
import Link from 'next/link';
import SiteHeader from '@/components/SiteHeader';
import SiteFooter from '@/components/SiteFooter';
import HeaderDrawer from '@/components/HeaderDrawer';
import { Card } from '@/components/ui/card';

import consoleHeader from '@/public/docs/console-header.png';
import consoleProcessor from '@/public/docs/console-processor.png';
import consoleToolbar from '@/public/docs/console-toolbar.png';
import consoleEditor from '@/public/docs/console-editor.png';
import consoleRegisters from '@/public/docs/console-registers.png';
import consoleOutput from '@/public/docs/console-output.png';
import consoleMemory from '@/public/docs/console-memory.png';
import pgToolbar from '@/public/docs/pg-toolbar.png';
import pgPalette from '@/public/docs/pg-palette.png';
import pgPins from '@/public/docs/pg-pins.png';
import pgAndGate from '@/public/docs/pg-and-gate.png';
import pgTruthTable from '@/public/docs/pg-truth-table.png';
import pgClockControls from '@/public/docs/pg-clock-controls.png';
import pgCounter from '@/public/docs/pg-counter.png';
import pgExamples from '@/public/docs/pg-examples.png';
import pgPinName from '@/public/docs/pg-pin-name.png';
import convertCode from '@/public/docs/convert-code.png';
import convertMenuConsole from '@/public/docs/convert-menu-console.png';
import convertPreviewGates from '@/public/docs/convert-preview-gates.png';
import convertResultCircuit from '@/public/docs/convert-result-circuit.png';
import convertMenuPlayground from '@/public/docs/convert-menu-playground.png';
import convertPreviewCode from '@/public/docs/convert-preview-code.png';
import convertError from '@/public/docs/convert-error.png';
import themeMenu from '@/public/docs/theme-menu.png';
import themeMarkdown from '@/public/docs/theme-markdown.png';

export const metadata: Metadata = {
  title: 'Docs · MPMC Emulator',
  description: 'How to use the Console, the Logic Playground and code-to-gates conversion.',
};

const SECTIONS = [
  { id: 'start', title: 'Getting started' },
  { id: 'console', title: 'Console' },
  { id: 'playground', title: 'Playground' },
  { id: 'convert', title: 'Code ⇄ gates' },
  { id: 'themes', title: 'Themes' },
];

/** A cropped screenshot. `width` is the display width in CSS pixels (images are 2x). */
function Shot({ src, alt, width }: { src: StaticImageData; alt: string; width?: number }) {
  const w = width ?? Math.min(src.width / 2, 720);
  return (
    <figure className="my-4">
      <Image
        src={src}
        alt={alt}
        width={w}
        height={Math.round((src.height / src.width) * w)}
        className="max-w-full h-auto rounded-md border bg-background"
      />
      <figcaption className="mt-1 text-xs text-muted-foreground">{alt}</figcaption>
    </figure>
  );
}

function Step({ id, title, children }: { id: string; title: string; children: React.ReactNode }) {
  return (
    <div id={id} className="scroll-mt-24 border-t pt-5 first:border-t-0 first:pt-0">
      <h3 className="font-semibold">{title}</h3>
      <div className="mt-2 space-y-2 text-sm leading-6 text-muted-foreground [&_strong]:text-foreground [&_code]:rounded [&_code]:bg-muted [&_code]:px-1 [&_code]:font-mono [&_code]:text-foreground">
        {children}
      </div>
    </div>
  );
}

function Section({ id, title, intro, children }: { id: string; title: string; intro: string; children: React.ReactNode }) {
  return (
    <Card id={id} className="scroll-mt-24 border-2">
      <div className="px-4 py-2 border-b bg-muted/30">
        <h2 className="font-semibold">{title}</h2>
      </div>
      <div className="space-y-6 p-4 sm:p-6">
        <p className="text-sm">{intro}</p>
        {children}
      </div>
    </Card>
  );
}

const pre = 'overflow-x-auto rounded-md border bg-muted/30 p-3 font-mono text-xs text-foreground';

export default function DocsPage() {
  return (
    <div className="min-h-screen flex flex-col bg-gradient-to-br from-slate-50 to-slate-100 dark:from-slate-950 dark:to-slate-900">
      <SiteHeader title="Docs" subtitle="How each part of the app works" actions={<HeaderDrawer />} />

      <main className="container mx-auto px-4 py-6 flex-1">
        <div className="grid grid-cols-1 lg:grid-cols-4 gap-6">
          <nav aria-label="On this page" className="lg:sticky lg:top-24 lg:self-start">
            <Card className="border-2 p-4">
              <h3 className="font-semibold text-sm mb-3">On this page</h3>
              <ul className="space-y-1 text-sm">
                {SECTIONS.map((s) => (
                  <li key={s.id}>
                    <a href={`#${s.id}`} className="text-muted-foreground hover:text-foreground hover:underline">
                      {s.title}
                    </a>
                  </li>
                ))}
              </ul>
            </Card>
          </nav>

          <div className="lg:col-span-3 space-y-6">
            <Section
              id="start"
              title="Getting started"
              intro="The app has two workspaces. The Console runs 8086 and 8051 assembly. The Playground simulates logic gates, clocks and flip-flops. Switch between them with the tabs in the header."
            >
              <Shot src={consoleHeader} alt="Section tabs in the header" />
              <ol className="list-decimal space-y-1 pl-5 text-sm text-muted-foreground">
                <li>Open the <Link href="/" className="underline">Console</Link>, pick a processor and write code.</li>
                <li>Press <strong className="text-foreground">Run</strong> or <strong className="text-foreground">Step</strong> and watch the registers.</li>
                <li>Open the <Link href="/playground" className="underline">Playground</Link> to build circuits, or convert 8051 bit code into one.</li>
              </ol>
              <p className="text-sm text-muted-foreground">
                For quick help while you work, press the round <strong className="text-foreground">?</strong> button at
                the bottom left of the Console or the Playground. Each topic there links back to the matching part of
                this page.
              </p>
            </Section>

            <Section
              id="console"
              title="Console"
              intro="Write assembly, run it, and inspect registers, flags and memory."
            >
              <Step id="console-processor" title="1. Choose the processor">
                <p>Use the menu in the header. Each processor keeps its own saved code.</p>
                <Shot src={consoleProcessor} alt="Processor menu" />
              </Step>
              <Step id="console-code" title="2. Write code">
                <p>Type in the Assembly Editor. Your code is saved in the browser as you type.</p>
                <Shot src={consoleEditor} alt="Assembly Editor with the 8086 example" />
              </Step>
              <Step id="console-run" title="3. Run, step and reset">
                <p>
                  <strong>Run</strong> (key <code>R</code>) runs to the end. <strong>Step</strong> (<code>S</code>) runs one
                  instruction. <strong>Reset</strong> (<code>X</code>) clears registers and memory. The <code>&gt;_</code>{' '}
                  button shows or hides the console output.
                </p>
                <p>
                  On the right: <strong>Convert</strong> (see <a href="#convert" className="underline">Code ⇄ gates</a>),{' '}
                  <strong>Memory</strong> (<code>M</code>) to read or write memory, <strong>Ext Mem</strong> (8051 only) to
                  load test data for <code>MOVX</code>, and the save and open icons to download or load an
                  <code>.asm</code> file.
                </p>
                <Shot src={consoleToolbar} alt="Console toolbar" width={720} />
              </Step>
              <Step id="console-results" title="4. Read the results">
                <p>Registers show hex and decimal. Flags that are set are filled in.</p>
                <Shot src={consoleRegisters} alt="Registers and flags after running the example" width={300} />
                <p>Console Output lists each executed instruction and any errors.</p>
                <Shot src={consoleOutput} alt="Console Output" />
                <p>Memory View shows memory from the address you type.</p>
                <Shot src={consoleMemory} alt="Memory View" width={360} />
              </Step>
            </Section>

            <Section
              id="playground"
              title="Playground"
              intro="Build a circuit from switches, gates and LEDs and watch the signals change live. Your circuit is saved in the browser."
            >
              <Step id="playground-add" title="1. Add parts">
                <p>Click a part in the list to place it on the canvas, then drag it where you want it.</p>
                <Shot src={pgPalette} alt="Parts list" width={190} />
              </Step>
              <Step id="playground-wire" title="2. Wire them">
                <p>
                  Inputs are on the left of a part and outputs on the right. Drag from an output dot to an input dot.
                  An input takes one wire, and an output can feed many. Each pin shows its current level (0 or 1).
                  Wires carrying 1 turn green.
                </p>
                <p>To remove a part or wire, click it and press <code>Delete</code> or <code>Backspace</code>.</p>
                <Shot src={pgPins} alt="Pins and live wires: both switches on, AND output is 1" />
              </Step>
              <Step id="playground-truth" title="3. Flip switches and read the truth table">
                <p>
                  Click <strong>OFF</strong>/<strong>ON</strong> on a switch. Click any part to see its symbol and truth
                  table on the right; the row that matches the live inputs is highlighted.
                </p>
                <Shot src={pgAndGate} alt="AND gate example with both switches on and the LED lit" />
                <Shot src={pgTruthTable} alt="Truth table for the selected AND gate" width={360} />
              </Step>
              <Step id="playground-clock" title="4. Use the clock">
                <p>
                  Clocks drive flip-flops and counters. <strong>Run clock</strong> ticks at the chosen speed,{' '}
                  <strong>Step</strong> flips the clock once (half a period), and <strong>Reset</strong> puts flip-flops and
                  counters back to 0.
                </p>
                <Shot src={pgClockControls} alt="Clock controls" width={400} />
                <Shot src={pgCounter} alt="Counter with LEDs after 3 clock pulses: LEDs show binary 0011" />
              </Step>
              <Step id="playground-examples" title="5. Load an example or start over">
                <p>
                  <strong>Load example</strong> replaces the canvas with a ready circuit (adders, multiplexer, latch,
                  counters and more) and shows what to try. <strong>Clear</strong> empties the canvas.
                </p>
                <Shot src={pgExamples} alt="Example menu" width={190} />
                <Shot src={pgToolbar} alt="Playground toolbar" width={720} />
              </Step>
              <Step id="playground-pins" title="6. Name pins (for conversion)">
                <p>
                  Switches and LEDs show a pin name such as <code>P2.0</code>, or <code>+pin</code> if they have none. Click
                  it to set the 8051 pin used when converting the circuit to code. Unnamed ones get a pin automatically.
                </p>
                <Shot src={pgPinName} alt="LED with pin name P2.0" width={170} />
              </Step>
            </Section>

            <Section
              id="convert"
              title="Code ⇄ gates"
              intro="8051 bit instructions behave like logic gates, so straight-line bit code can become a circuit and a circuit of gates can become code. Both pages have a Convert menu."
            >
              <Step id="convert-code" title="Code to gates">
                <p>
                  Select <strong>Intel 8051</strong> and write bit code. Port pins you read become switches and port pins
                  you write become LEDs.
                </p>
                <Shot src={convertCode} alt="8051 half adder in bit instructions" />
                <p>Open <strong>Convert</strong> and pick <strong>Convert code to gates</strong>.</p>
                <Shot src={convertMenuConsole} alt="Convert menu on the Console" width={300} />
                <p>Check the preview, then confirm. Nothing changes until you do.</p>
                <Shot src={convertPreviewGates} alt="Preview: inputs, gates and outputs" />
                <p>The Playground opens with the circuit. Flip the switches to test it.</p>
                <Shot src={convertResultCircuit} alt="The converted circuit: XOR and AND" />
              </Step>
              <Step id="convert-gates" title="Gates to code">
                <p>
                  In the Playground, open <strong>Convert</strong> and pick <strong>Convert circuit to code</strong>. The
                  preview shows the code; confirming puts it in the Console&apos;s 8051 editor.
                </p>
                <Shot src={convertMenuPlayground} alt="Convert menu in the Playground" width={300} />
                <Shot src={convertPreviewCode} alt="Preview of the generated 8051 code" />
              </Step>
              <Step id="convert-back" title="Going back after edits">
                <p>
                  <strong>Go back to the converted …</strong> in the same menu restores the last conversion if you have
                  changed things since.
                </p>
              </Step>
              <Step id="convert-limits" title="What can be converted">
                <p>Code to gates accepts:</p>
                <pre className={pre}>{`MOV C, bit     MOV bit, C
ANL C, bit     ANL C, /bit     ; / means NOT
ORL C, bit     ORL C, /bit
CPL bit|C      CLR bit|C|A     SETB bit|C     CPL A
MOV A, Pn|#n   MOV Pn, A|#n
ANL|ORL|XRL A, Pn|#n           ; 8 gates side by side
NOP  ORG  END  labels  and one SJMP back at the very end`}</pre>
                <p>
                  Bits are <code>C</code>, port pins (<code>P1.0</code>), RAM bits (<code>00H</code>, <code>20H.3</code>)
                  and <code>ACC.0</code>. Registers R0–R7, arithmetic such as <code>ADD</code>, jumps in the middle and
                  8086 code have no gate equivalent and are reported by line.
                </p>
                <p>
                  Gates to code accepts switches, constants, the seven gates and LEDs. Clocks, flip-flops, counters and
                  feedback loops (latches) are refused with a reason:
                </p>
                <Shot src={convertError} alt="Converting a counter: not supported" />
                <p>
                  Note: the Console can show and edit converted code, but its 8051 emulator cannot run bit instructions
                  yet.
                </p>
              </Step>
            </Section>

            <Section
              id="themes"
              title="Themes"
              intro="Open the menu (☰) in the header. Dark switches between light and dark. Markdown adds a monospace, dashed-border style on top of either."
            >
              <Shot src={themeMenu} alt="Menu with theme buttons" width={260} />
              <Shot src={themeMarkdown} alt="Playground in the Markdown theme" />
            </Section>
          </div>
        </div>
      </main>

      <SiteFooter />
    </div>
  );
}
