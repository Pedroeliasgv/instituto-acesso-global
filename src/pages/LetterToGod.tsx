
import {
  ArrowLeft,
  Lock,
  Send,
  Heart,
  Download,
} from "lucide-react";
import { useState } from "react";

export default function LetterToGod() {
  const [letter, setLetter] = useState("");
  const [choice, setChoice] = useState<"private" | "shared">("private");
  const [saved, setSaved] = useState(false);

  function savePrivateLetter() {
    if (!letter.trim()) return;

    const letters = JSON.parse(
      localStorage.getItem("privateLettersToGod") || "[]",
    );

    letters.push({
      id: crypto.randomUUID(),
      content: letter,
      createdAt: new Date().toISOString(),
    });

    localStorage.setItem(
      "privateLettersToGod",
      JSON.stringify(letters),
    );

    setSaved(true);
  }

  function downloadLetter() {
    if (!letter.trim()) return;

    const date = new Date().toLocaleDateString("pt-BR");

    const content = `UMA CARTA PARA DEUS

Data: ${date}

Querido Deus,

${letter}

Com carinho.
`;

    const blob = new Blob(["\uFEFF", content], {
      type: "text/plain;charset=utf-8",
    });

    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");

    link.href = url;
    link.download = `carta-para-deus-${new Date().toISOString().slice(0, 10)}.txt`;

    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);

    URL.revokeObjectURL(url);
  }

  return (
    <main className="min-h-screen bg-[#f5f1e9] px-5 py-10 text-[#24221e] sm:px-8">
      <div className="mx-auto max-w-3xl">
        <a
          href="/"
          className="mb-16 inline-flex items-center gap-2 text-xs uppercase tracking-[0.15em] text-[#777166] transition hover:text-black"
        >
          <ArrowLeft size={15} />
          Voltar ao Instituto
        </a>

        <header className="mb-12 text-center">
          <span className="mb-5 block text-xs uppercase tracking-[0.3em] text-[#958a76]">
            Um momento com Deus
          </span>

          <h1 className="font-serif text-4xl leading-tight sm:text-6xl">
            Uma Carta para Deus
          </h1>

          <p className="mx-auto mt-6 max-w-xl text-sm leading-7 text-[#777166] sm:text-base">
            Existem sentimentos que nem sempre conseguimos expressar
            em voz alta. Aqui, você pode escrever com liberdade.
            Sem pressa. Sem julgamentos.
          </p>
        </header>

        <section className="border border-[#ded7ca] bg-[#fffdf8] p-6 shadow-sm sm:p-12">
          <div className="mb-8 flex items-center justify-between border-b border-[#e9e3d8] pb-5">
            <span className="font-serif text-xl italic text-[#8b806d]">
              Querido Deus,
            </span>

            <Heart size={18} className="text-[#aa9475]" />
          </div>

          <label htmlFor="letter" className="sr-only">
            Escreva sua carta
          </label>

          <textarea
            id="letter"
            value={letter}
            onChange={(event) => {
              setLetter(event.target.value);
              setSaved(false);
            }}
            placeholder="Hoje eu gostaria de conversar contigo sobre..."
            className="min-h-[350px] w-full resize-y bg-transparent font-serif text-lg leading-9 text-[#39352f] outline-none placeholder:text-[#b5ad9f]"
          />

          <div className="mt-8 border-t border-[#e9e3d8] pt-7">
            <p className="mb-4 text-xs font-semibold uppercase tracking-[0.15em] text-[#8b806d]">
              O que deseja fazer com sua carta?
            </p>

            <div className="grid gap-3 sm:grid-cols-2">
              <button
                type="button"
                onClick={() => setChoice("private")}
                className={`flex items-start gap-3 border p-4 text-left transition ${
                  choice === "private"
                    ? "border-[#8b806d] bg-[#f5f1e9]"
                    : "border-[#e9e3d8] hover:border-[#b8aa96]"
                }`}
              >
                <Lock size={19} className="mt-1 shrink-0" />

                <span>
                  <strong className="block text-sm">
                    Guardar só para mim
                  </strong>

                  <span className="mt-1 block text-xs leading-5 text-[#827b70]">
                    Sua carta fica salva neste dispositivo.
                  </span>
                </span>
              </button>

              <button
                type="button"
                onClick={() => setChoice("shared")}
                className={`flex items-start gap-3 border p-4 text-left transition ${
                  choice === "shared"
                    ? "border-[#8b806d] bg-[#f5f1e9]"
                    : "border-[#e9e3d8] hover:border-[#b8aa96]"
                }`}
              >
                <Send size={19} className="mt-1 shrink-0" />

                <span>
                  <strong className="block text-sm">
                    Compartilhar com o Instituto
                  </strong>

                  <span className="mt-1 block text-xs leading-5 text-[#827b70]">
                    Envie sua carta para a equipe do Instituto.
                  </span>
                </span>
              </button>
            </div>

            <button
              type="button"
              disabled={!letter.trim() || choice === "shared"}
              onClick={savePrivateLetter}
              className="mt-6 w-full bg-[#292720] px-6 py-4 text-xs font-semibold uppercase tracking-[0.16em] text-white transition hover:bg-[#454034] disabled:cursor-not-allowed disabled:opacity-40"
            >
              {choice === "private"
                ? "Guardar minha carta"
                : "Compartilhamento em breve"}
            </button>

            <button
              type="button"
              disabled={!letter.trim()}
              onClick={downloadLetter}
              className="mt-3 flex w-full items-center justify-center gap-3 border border-[#cfc6b8] px-6 py-4 text-xs font-semibold uppercase tracking-[0.16em] text-[#494337] transition hover:border-[#8b806d] hover:bg-[#f5f1e9] disabled:cursor-not-allowed disabled:opacity-40"
            >
              <Download size={17} />
              Baixar minha carta
            </button>

            {saved && (
              <p className="mt-4 text-center text-sm text-green-800">
                Sua carta foi guardada neste dispositivo.
              </p>
            )}

            <p className="mt-5 text-center text-xs leading-6 text-[#958d80]">
              Suas palavras merecem respeito. Você decide o que deseja
              compartilhar.
            </p>
          </div>
        </section>

        <p className="mt-10 text-center font-serif text-sm italic text-[#958d80]">
          "Derramem diante dele o coração de vocês."
          <br />
          Salmos 62:8
        </p>
      </div>
    </main>
  );
}
