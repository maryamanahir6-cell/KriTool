import { Mail } from 'lucide-react';

export default function ContactPage() {
  return (
    <section className="kt-section kt-container" aria-labelledby="kt-contact-title">
      <h1 id="kt-contact-title">Contact</h1>
      <p>Une question sur votre compte ou votre location ? Contactez l??quipe KriTool par e-mail.</p>
      <a className="kt-button kt-button-orange" href="mailto:contact@KriTool.ma">
        <Mail size={18} aria-hidden="true" /> contact@KriTool.ma
      </a>
    </section>
  );
}
