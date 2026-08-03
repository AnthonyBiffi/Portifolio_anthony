'use client';
import { motion } from 'framer-motion';
export function SectionHeading({ eyebrow, title, text }: { eyebrow: string; title: string; text?: string }) { return <motion.div initial={{ opacity: 0, y: 18 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true, amount: .3 }} transition={{ duration: .5 }} className="max-w-2xl"><p className="eyebrow">{eyebrow}</p><h2 className="heading">{title}</h2>{text && <p className="copy mt-5">{text}</p>}</motion.div>; }
