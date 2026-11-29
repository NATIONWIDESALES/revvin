import { Component, ReactNode } from "react";
import { reportFailure } from "@/lib/reportFailure";
import { chunkReloadStarted, isChunkLoadError, recoverChunkLoad } from "@/lib/chunkRecovery";
import { Button } from "@/components/ui/button";
import { AlertTriangle } from "lucide-react";

interface Props {
  children: ReactNode;
}

interface State {
  hasError: boolean;
  error?: Error;
}

class ErrorBoundary extends Component<Props, State> {
  constructor(props: Props) {
    super(props);
    this.state = { hasError: false };
  }

  static getDerivedStateFromError(error: Error): State {
    return { hasError: true, error };
  }

  componentDidCatch(error: Error, info: React.ErrorInfo) {
    // A stale-deploy chunk error reloads once and is not a crash. If the guard
    // already used its reload, the page still fails and it reports as usual.
    if (isChunkLoadError(error) && recoverChunkLoad(error)) return;
    if (chunkReloadStarted()) return;
    // Secondary errors from a stale module can surface just before the preload
    // listener starts the reload; recheck briefly so those are not reported.
    const componentStack = info.componentStack;
    setTimeout(() => {
      if (!chunkReloadStarted()) reportFailure("render_crash", { error, componentStack });
    }, 1500);
    console.error("ErrorBoundary caught:", error, info.componentStack);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="flex min-h-screen items-center justify-center bg-background px-6">
          <div className="max-w-md text-center space-y-4">
            <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-destructive/10">
              <AlertTriangle className="h-7 w-7 text-destructive" />
            </div>
            <h1 className="text-2xl font-bold text-foreground">Something went wrong</h1>
            <p className="text-muted-foreground">
              An unexpected error occurred. Please try refreshing the page.
            </p>
            <div className="flex gap-3 justify-center">
              <Button onClick={() => window.location.reload()}>Refresh Page</Button>
              <Button variant="outline" onClick={() => { this.setState({ hasError: false }); window.location.href = "/"; }}>
                Go Home
              </Button>
            </div>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}

export default ErrorBoundary;
