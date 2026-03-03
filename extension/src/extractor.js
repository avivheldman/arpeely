import { Readability } from "@mozilla/readability";

export function extract() {
  const doc = document.cloneNode(true);
  const article = new Readability(doc).parse();

  return {
    url: window.location.href,
    title: article?.title || document.title,
    content: article?.textContent || document.body.innerText,
  };
}
