import { ArrowLeft } from "lucide-react";

export default function NotFound() {
  return (
    <main className="grid min-h-screen place-items-center bg-[#f5f3ef] px-6 text-[#171715]">
      <div className="max-w-md text-center">
        <p className="text-xs uppercase tracking-[0.2em] text-black/45">Página não encontrada</p>
        <h1 className="mt-4 font-display text-5xl tracking-[-0.05em]">Vamos voltar à loja.</h1>
        <a href="/" className="mt-8 inline-flex items-center gap-2 bg-[#171715] px-5 py-3 text-sm text-white transition hover:bg-black/75">
          <ArrowLeft size={15} /> Voltar para a loja
        </a>
      </div>
    </main>
  );
}
