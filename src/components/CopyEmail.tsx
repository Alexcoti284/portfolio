// Email grande: al hacer clic se copia y LA MASCOTA lo dice en su bocadillo
// (si no se puede copiar, abre el correo). Sin texto de ayuda: el cambio de
// color al pasar por encima ya lo dice todo.
export default function CopyEmail({ email, done }: { email: string; done: string }) {
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(email);
      window.dispatchEvent(new CustomEvent('guide-say', { detail: done }));
    } catch {
      window.location.href = `mailto:${email}`;
    }
  };
  return (
    <button type="button" className="copy-email" onClick={copy}>
      <span className="addr">{email}</span>
    </button>
  );
}
