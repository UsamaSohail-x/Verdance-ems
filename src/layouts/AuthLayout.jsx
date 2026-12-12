import Logo from '../components/Logo';

export default function AuthLayout({ children, image, imageAlt, quote }) {
  return (
    <div className="grid min-h-screen bg-white lg:grid-cols-[1fr_1.05fr]">
      <div className="flex flex-col px-5 py-6 sm:px-10 lg:px-16">
        <Logo />
        <div className="flex flex-1 items-center py-10">
          <div className="mx-auto w-full max-w-[400px]">{children}</div>
        </div>
        <p className="text-[11.5px] text-ink-muted">University frontend prototype. Sign-in is a demonstration and all environmental readings are simulated.</p>
      </div>
      <div className="relative hidden overflow-hidden lg:block">
        <img src={image} alt={imageAlt} className="absolute inset-0 h-full w-full object-cover" />
        <div className="absolute inset-0 bg-gradient-to-t from-forest-deep/90 via-forest-deep/25 to-transparent" />
        <div className="absolute inset-x-0 bottom-0 p-10 text-white">
          <div className="max-w-md">{quote}</div>
        </div>
      </div>
    </div>
  );
}
