'use client';
import Link from 'next/link';
import { ArrowUpRight, Github } from 'lucide-react';
import { motion } from 'framer-motion';
import { SectionHeading } from '@/components/section-heading';
import { projects } from '@/constants/projects';
export function Projects() {
  return (
    <section id="projetos" className="section border-y border-white/[.06] bg-zinc-900/20">
      <div className="shell">
        <SectionHeading
          eyebrow="Projetos selecionados"
          title="Soluções pensadas para mover negócios."
          text="Cada produto é desenhado em torno de uma operação real — priorizando clareza, velocidade e impacto mensurável."
        />
        <div className="mt-14 grid gap-5 md:grid-cols-2 lg:grid-cols-3">
          {projects.map((project, i) => (
            <motion.article
              initial={{ opacity: 0, y: 20 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true }}
              transition={{ delay: i * 0.05 }}
              key={project.slug}
              className="group overflow-hidden rounded-2xl border border-white/[.07] bg-zinc-900"
            >
              <div className={`relative h-44 overflow-hidden bg-gradient-to-br ${project.gradient}`}>
                <div className="absolute inset-x-7 top-8 rounded-t-xl border border-white/10 bg-zinc-950/75 p-4 shadow-2xl backdrop-blur">
                  <div className="mb-4 flex gap-1.5">
                    <i className="h-1.5 w-1.5 rounded-full bg-red-400" />
                    <i className="h-1.5 w-1.5 rounded-full bg-yellow-400" />
                    <i className="h-1.5 w-1.5 rounded-full bg-green-400" />
                  </div>
                  <div className="flex gap-2">
                    <span className="h-12 flex-1 rounded bg-white/[.07]" />
                    <span className="h-12 w-1/3 rounded bg-blue-500/30" />
                  </div>
                </div>
              </div>
              <div className="p-6">
                <h3 className="text-lg font-semibold text-white">{project.name}</h3>
                <p className="mt-2 min-h-12 text-sm leading-6 text-zinc-400">{project.description}</p>
                <p className="mt-4 text-xs font-medium text-blue-400">{project.stack}</p>
                <ul className="mt-5 space-y-2 border-t border-white/[.07] pt-5">
                  {project.features.map((feature) => (
                    <li key={feature} className="text-xs text-zinc-500">
                      — {feature}
                    </li>
                  ))}
                </ul>
                <div className="mt-6 flex gap-4">
                  {project.demoUrl ? (
                    <a
                      href={project.demoUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1.5 text-sm font-medium text-zinc-200 hover:text-blue-400"
                    >
                      Abrir demo <ArrowUpRight size={15} />
                    </a>
                  ) : (
                    <Link
                      href={`/projetos/${project.slug}`}
                      className="inline-flex items-center gap-1.5 text-sm font-medium text-zinc-200 hover:text-blue-400"
                    >
                      Demo <ArrowUpRight size={15} />
                    </Link>
                  )}
                  <a
                    href={process.env.NEXT_PUBLIC_GITHUB_URL ?? 'https://github.com/AnthonyBiffi'}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1.5 text-sm font-medium text-zinc-400 hover:text-white"
                  >
                    <Github size={15} /> GitHub
                  </a>
                </div>
              </div>
            </motion.article>
          ))}
        </div>
        <div className="mt-10 text-center">
          <Link href="/projetos" className="text-sm font-medium text-zinc-400 transition hover:text-blue-400">
            Ver todas as demonstrações →
          </Link>
        </div>
      </div>
    </section>
  );
}
