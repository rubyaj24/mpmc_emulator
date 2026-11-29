import SiteHeader from '@/components/SiteHeader';
import SiteFooter from '@/components/SiteFooter';
import HeaderDrawer from '@/components/HeaderDrawer';
import Playground from '@/components/playground/Playground';
import { HelpSidebar } from '@/components/HelpSidebar';

export default function PlaygroundPage() {
  return (
    <div className="min-h-screen flex flex-col bg-gradient-to-br from-slate-50 to-slate-100 dark:from-slate-950 dark:to-slate-900">
      <SiteHeader
        title="Logic Playground"
        subtitle="Wire gates, clocks and flip-flops"
        actions={<HeaderDrawer />}
      />
      <main className="container mx-auto px-4 py-6 flex-1">
        <Playground />
      </main>
      <HelpSidebar page="playground" />
      <SiteFooter>
        <p className="mt-1">Click a part to see its symbol and truth table</p>
      </SiteFooter>
    </div>
  );
}
