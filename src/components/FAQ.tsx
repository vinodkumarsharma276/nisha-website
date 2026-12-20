import { Plus } from 'lucide-react';
import SectionHeading from './ui/SectionHeading';
import Reveal from './ui/Reveal';
import { FAQS } from '../data/site';

const faqs = FAQS;

const FAQ = () => (
  <section id="faq" className="bg-paper py-24 lg:py-32">
    <div className="max-w-7xl mx-auto px-5 sm:px-8 grid lg:grid-cols-12 gap-12">
      <div className="lg:col-span-4">
        <SectionHeading
          eyebrow="FAQ"
          title={
            <>
              Questions, <em>answered.</em>
            </>
          }
          intro="Can't find what you're looking for? Send a message — no question is too small."
        />
      </div>
      <div className="lg:col-span-8 border-t border-ink/15">
        {faqs.map((f, i) => (
          <Reveal key={f.q} delay={i * 70} className="border-b border-ink/15">
            <details className="group" open={i === 0}>
              <summary className="flex items-start justify-between gap-6 py-6 sm:py-7">
                <span className="font-display text-[21px] sm:text-2xl leading-snug text-ink group-hover:text-accent transition-colors">{f.q}</span>
                <span className="acc-icon mt-0.5 w-9 h-9 shrink-0 rounded-full border border-ink/20 flex items-center justify-center text-ink">
                  <Plus className="w-4 h-4" />
                </span>
              </summary>
              <p className="acc-body pb-7 pr-12 text-[16.5px] leading-relaxed text-ink-soft">{f.a}</p>
            </details>
          </Reveal>
        ))}
      </div>
    </div>
  </section>
);

export default FAQ;
