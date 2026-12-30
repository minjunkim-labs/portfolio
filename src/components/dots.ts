// The small disc pictures turn over once when they come into view. In a list, the picture that was opened travels to its page.
const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
const pictures = document.querySelectorAll<SVGSVGElement>("[data-dots]");

if (!calm) {
  document.documentElement.classList.add("turning");
  const seen = new IntersectionObserver((entries) => {
    for (const { target, isIntersecting } of entries) {
      if (!isIntersecting) continue;
      const paths = target.querySelectorAll<SVGPathElement>(".turn");
      const wait = Math.min(28, 900 / paths.length);
      paths.forEach((path, i) => {
        path.style.transitionDelay = path.style.animationDelay = `${Math.round(i * wait)}ms`;
      });
      target.classList.add("seen");
      seen.unobserve(target);
    }
  }, { threshold: 0.4 });
  for (const svg of pictures) {
    seen.observe(svg);
    svg.closest("a")?.addEventListener("click", () => {
      for (const other of pictures) other.style.viewTransitionName = other === svg ? "picture" : "";
    });
  }
}
