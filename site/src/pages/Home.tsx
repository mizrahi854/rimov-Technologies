import { Hero } from "../sections/Hero";
import { GlassWork } from "../sections/GlassWork";
import { Services } from "../sections/Services";
import { Marquee } from "../sections/Marquee";
import { Connect } from "../sections/Connect";
import { Process } from "../sections/Process";
import { About } from "../sections/About";
import { Faq } from "../sections/Faq";
import { Contact } from "../sections/Contact";

// Testimonials are intentionally absent: none were supplied, and none will be invented.
export function Home() {
  return (
    <>
      <Hero />
      <GlassWork />
      <Marquee />
      <Services />
      <Connect />
      <Process />
      <About />
      <Faq />
      <Contact />
    </>
  );
}
