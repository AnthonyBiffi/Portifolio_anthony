'use client';
import { Github, Linkedin, Mail, Send, MessageCircle } from 'lucide-react';
import { FormEvent, useState } from 'react';

const emailTo = process.env.NEXT_PUBLIC_EMAIL_TO ?? 'anthonymendesbiffi@gmail.com';
const whatsappNumber = process.env.NEXT_PUBLIC_WHATSAPP_NUMBER ?? '5511943355091';
const whatsappBaseUrl = process.env.NEXT_PUBLIC_WHATSAPP_URL ?? `https://wa.me/${whatsappNumber}`;
const linkedinUrl = process.env.NEXT_PUBLIC_LINKEDIN_URL ?? 'https://www.linkedin.com/in/anthony-mendes-biffi-9668952b6';
const githubUrl = process.env.NEXT_PUBLIC_GITHUB_URL ?? 'https://github.com/AnthonyBiffi';

export function Contact() {
  const [sent, setSent] = useState(false);
  const [method, setMethod] = useState<'email' | 'whatsapp'>('email');
  const [name, setName] = useState('');
  const [replyEmail, setReplyEmail] = useState('');
  const [message, setMessage] = useState('');

  function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();

    const subject = `Contato pelo portfólio | ${name || 'Contato'}`;
    const body = `Nome: ${name}\nE-mail: ${replyEmail}\n\nMensagem:\n${message}`;

    if (method === 'email') {
      const mailtoLink = `mailto:${emailTo}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
      window.location.href = mailtoLink;
    } else {
      const whatsappMessage = `Olá, meu nome é ${name || '...'}.\n\n${message}\n\nE-mail de contato: ${replyEmail}`;
      window.open(`${whatsappBaseUrl}?text=${encodeURIComponent(whatsappMessage)}`, '_blank');
    }

    setSent(true);
  }

  return (
    <section id="contato" className="section border-t border-white/[.06]">
      <div className="shell">
        <div className="relative overflow-hidden rounded-3xl border border-blue-400/15 bg-zinc-900 px-6 py-12 md:p-14">
          <div className="absolute right-0 top-0 h-80 w-80 rounded-full bg-blue-600/15 blur-[90px]" />

          <div className="relative grid gap-12 lg:grid-cols-[.9fr_1.1fr]">
            <div>
              <p className="eyebrow">Vamos conversar</p>
              <h2 className="heading">Seu próximo projeto começa com uma boa conversa.</h2>
              <p className="copy mt-5">
                Escolha o canal que prefere: WhatsApp ou e-mail. Todas as mensagens chegam direto para {emailTo}.
              </p>

              <div className="mt-8 flex flex-wrap gap-3">
                <a
                  aria-label="WhatsApp"
                  href={whatsappBaseUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="rounded-lg border border-white/10 p-3 text-zinc-300 transition hover:border-blue-500 hover:text-white"
                >
                  <MessageCircle size={19} />
                </a>
                <a
                  aria-label="E-mail"
                  href={`mailto:${emailTo}`}
                  className="rounded-lg border border-white/10 p-3 text-zinc-300 transition hover:border-blue-500 hover:text-white"
                >
                  <Mail size={19} />
                </a>
                <a
                  aria-label="LinkedIn"
                  href={linkedinUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="rounded-lg border border-white/10 p-3 text-zinc-300 transition hover:border-blue-500 hover:text-white"
                >
                  <Linkedin size={19} />
                </a>
                <a
                  aria-label="GitHub"
                  href={githubUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="rounded-lg border border-white/10 p-3 text-zinc-300 transition hover:border-blue-500 hover:text-white"
                >
                  <Github size={19} />
                </a>
              </div>
            </div>

            <form onSubmit={submit} className="grid gap-4">
              <div className="grid gap-3 rounded-3xl border border-white/10 bg-zinc-950 p-4">
                <p className="text-sm font-medium text-white">Como deseja enviar?</p>
                <div className="flex flex-wrap gap-3">
                  <button
                    type="button"
                    onClick={() => setMethod('email')}
                    className={`rounded-full px-4 py-2 text-sm transition ${method === 'email' ? 'bg-blue-600 text-white' : 'border border-white/10 text-zinc-300 hover:border-blue-500 hover:text-white'}`}
                  >
                    E-mail
                  </button>
                  <button
                    type="button"
                    onClick={() => setMethod('whatsapp')}
                    className={`rounded-full px-4 py-2 text-sm transition ${method === 'whatsapp' ? 'bg-blue-600 text-white' : 'border border-white/10 text-zinc-300 hover:border-blue-500 hover:text-white'}`}
                  >
                    WhatsApp
                  </button>
                </div>
              </div>

              <label className="text-sm text-zinc-400">
                Nome
                <input
                  value={name}
                  onChange={(event) => setName(event.target.value)}
                  required
                  placeholder="Como podemos te chamar?"
                  className="mt-2 w-full rounded-xl border border-white/10 bg-zinc-950 px-4 py-3.5 text-sm text-white outline-none transition placeholder:text-zinc-600 focus:border-blue-500"
                />
              </label>

              <label className="text-sm text-zinc-400">
                E-mail
                <input
                  value={replyEmail}
                  onChange={(event) => setReplyEmail(event.target.value)}
                  type="email"
                  required
                  placeholder="voce@empresa.com"
                  className="mt-2 w-full rounded-xl border border-white/10 bg-zinc-950 px-4 py-3.5 text-sm text-white outline-none transition placeholder:text-zinc-600 focus:border-blue-500"
                />
              </label>

              <label className="text-sm text-zinc-400">
                Mensagem
                <textarea
                  value={message}
                  onChange={(event) => setMessage(event.target.value)}
                  required
                  rows={4}
                  placeholder="Conte um pouco sobre seu projeto..."
                  className="mt-2 w-full resize-none rounded-xl border border-white/10 bg-zinc-950 px-4 py-3.5 text-sm text-white outline-none transition placeholder:text-zinc-600 focus:border-blue-500"
                />
              </label>

              <button className="mt-1 inline-flex items-center justify-center gap-2 rounded-xl bg-blue-600 px-5 py-3.5 text-sm font-medium transition hover:bg-blue-500">
                {sent ? 'Mensagem preparada — obrigado!' : 'Enviar mensagem'}
                <Send size={16} />
              </button>

              <p className="text-xs text-zinc-500">
                Ao enviar por e-mail, o cliente de e-mail será aberto com a mensagem pronta. Ao enviar por WhatsApp, você será levado para o chat do número disponível.
              </p>
            </form>
          </div>
        </div>
      </div>
    </section>
  );
}

