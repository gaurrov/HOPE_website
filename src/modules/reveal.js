// The only scroll motion on the site: content fades in and rises 12px as it enters the viewport.
// Nothing in the first viewport is animated, and lite mode skips it entirely.
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

const lite = () => document.documentElement.classList.contains('lite');

export function reveal(targets, { stagger = 0 } = {}) {
  if (lite()) return;
  // Anything already in the first viewport stays still
  const nodes = gsap.utils.toArray(targets).filter((n) => scrollY > 40 || n.getBoundingClientRect().top >= innerHeight * 0.88);
  if (!nodes.length) return;
  // Siblings animate together (staggered) when their container arrives
  const groups = new Map();
  nodes.forEach((n) => groups.set(n.parentElement, [...(groups.get(n.parentElement) || []), n]));
  groups.forEach((group, parent) => {
    gsap.from(group, {
      autoAlpha: 0,
      y: 12,
      duration: 0.5,
      ease: 'power2.out',
      stagger: Math.min(stagger, 0.05),
      scrollTrigger: { trigger: group.length > 1 ? parent : group[0], start: 'top 88%', once: true },
    });
  });
}

// FAQ: one answer open at a time
export function setupFaq() {
  const items = [...document.querySelectorAll('.faq__item')];
  items.forEach((d) => {
    d.addEventListener('toggle', () => {
      if (!d.open) return;
      items.forEach((other) => other !== d && (other.open = false));
    });
  });
}
