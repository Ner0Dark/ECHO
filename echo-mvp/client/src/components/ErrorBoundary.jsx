import { Component } from 'react';

export default class ErrorBoundary extends Component {
  state = { error: null };
  static getDerivedStateFromError(error) { return { error }; }
  componentDidCatch(error, info) { console.error(error, info); }
  render() {
    if (!this.state.error) return this.props.children;
    return (
      <div className="h-dvh grid place-items-center p-6 text-center">
        <div className="max-w-sm space-y-4">
          <h1 className="text-2xl font-bold">Algo deu errado</h1>
          <p className="text-zinc-400">O site encontrou um erro inesperado. Recarregar costuma resolver.</p>
          <button onClick={() => location.reload()} className="rounded-full bg-echo px-6 py-2.5 font-bold hover:brightness-110 transition">Recarregar</button>
        </div>
      </div>
    );
  }
}
