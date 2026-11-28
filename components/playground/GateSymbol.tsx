import type { PartType } from '@/lib/sim/types';

const AND_BODY = 'M10 4 H26 A16 16 0 0 1 26 36 H10 Z';
const OR_BODY = 'M8 4 Q30 4 50 20 Q30 36 8 36 Q18 20 8 4 Z';
const XOR_EXTRA = 'M3 4 Q13 20 3 36';

interface GateSymbolProps {
  type: PartType;
  className?: string;
}

/** Standard (ANSI/distinctive-shape) logic symbol drawn as inline SVG. */
export default function GateSymbol({ type, className }: GateSymbolProps) {
  const bubble = (cx: number) => <circle cx={cx} cy={20} r={3} />;

  let shape: React.ReactNode;
  switch (type) {
    case 'AND':
      shape = <path d={AND_BODY} />;
      break;
    case 'NAND':
      shape = (
        <>
          <path d={AND_BODY} />
          {bubble(45)}
        </>
      );
      break;
    case 'OR':
      shape = <path d={OR_BODY} />;
      break;
    case 'NOR':
      shape = (
        <>
          <path d={OR_BODY} />
          {bubble(53)}
        </>
      );
      break;
    case 'XOR':
      shape = (
        <>
          <path d={OR_BODY} />
          <path d={XOR_EXTRA} />
        </>
      );
      break;
    case 'XNOR':
      shape = (
        <>
          <path d={OR_BODY} />
          <path d={XOR_EXTRA} />
          {bubble(53)}
        </>
      );
      break;
    case 'NOT':
      shape = (
        <>
          <path d="M12 5 L42 20 L12 35 Z" />
          {bubble(45)}
        </>
      );
      break;
    case 'DFF':
    case 'COUNTER4':
      shape = (
        <>
          <path d="M12 4 H48 V36 H12 Z" />
          <path d="M12 29 L19 32 L12 35" />
          <text x="30" y="19" textAnchor="middle" fontSize="10" fill="currentColor" stroke="none">
            {type === 'DFF' ? 'D FF' : 'CTR'}
          </text>
        </>
      );
      break;
    case 'LED':
      shape = (
        <>
          <path d="M18 8 L18 32 L40 20 Z" />
          <path d="M40 8 V32" />
          <path d="M42 8 L50 3 M46 12 L54 7" />
        </>
      );
      break;
    case 'SWITCH':
      shape = (
        <>
          <circle cx={12} cy={28} r={2.5} />
          <circle cx={48} cy={28} r={2.5} />
          <path d="M14 27 L44 12" />
        </>
      );
      break;
    case 'CONST':
      shape = (
        <>
          <path d="M18 10 H42 M30 10 V34" />
          <path d="M24 34 H36" />
        </>
      );
      break;
    case 'CLOCK':
      shape = <path d="M6 30 V10 H20 V30 H34 V10 H48 V30 H54" />;
      break;
  }

  return (
    <svg
      viewBox="0 0 60 40"
      className={className}
      fill="none"
      stroke="currentColor"
      strokeWidth={2}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      {shape}
    </svg>
  );
}
