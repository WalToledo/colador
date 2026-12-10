import Escaner from "./escaner";

export default function Home() {
  return (
    <main className="mx-auto w-full max-w-4xl p-8">
      <h1 className="text-4xl font-bold">🧪 Colador</h1>
      <p className="mt-2 text-lg text-zinc-500">
        El Advisor te dice si la puerta tiene cerradura. Colador prueba con la llave de otro.
      </p>
      <Escaner />
    </main>
  );
}
