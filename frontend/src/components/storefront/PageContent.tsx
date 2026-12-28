import { parsePageText } from "@/lib/storefront";

/** Renders a seller's page text as headings, paragraphs and lists. Text only: no HTML is injected. */
export function PageContent({ body }: { body: string }) {
  const blocks = parsePageText(body);
  return (
    <div className="space-y-4 text-[15px] leading-relaxed text-slate-700">
      {blocks.map((b, i) => {
        if (b.type === "h2") return <h2 key={i} className="pt-4 text-xl font-bold text-[#162338]">{b.text}</h2>;
        if (b.type === "ul")
          return (
            <ul key={i} className="list-disc space-y-1.5 pl-5">
              {b.items.map((item, j) => (
                <li key={j}>{item}</li>
              ))}
            </ul>
          );
        return <p key={i}>{b.text}</p>;
      })}
    </div>
  );
}
