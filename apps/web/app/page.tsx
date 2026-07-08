import { Button } from "@lms/ui/components/button";
import { Badge } from "@lms/ui/components/badge";
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@lms/ui/components/card";
import { ModeToggle } from "@lms/ui/components/mode-toggle";

export default function Home() {
  return (
    <div className="flex min-h-screen flex-col items-center justify-center gap-8 bg-background p-8 text-foreground">
      <div className="absolute top-4 right-4">
        <ModeToggle />
      </div>

      <div className="space-y-2 text-center">
        <h1 className="text-3xl font-bold tracking-tight">
          shadcn/ui + Tailwind CSS v4
        </h1>
        <p className="text-muted-foreground">
          Monorepo component library via @lms/ui
        </p>
      </div>

      <Card className="w-full max-w-md">
        <CardHeader>
          <CardTitle>Components</CardTitle>
          <CardDescription>
            All shadcn components are stored in{" "}
            <code className="rounded bg-muted px-1 py-0.5 text-xs font-mono">
              packages/ui/src/components
            </code>
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-sm font-medium">Button variants:</span>
            <Button size="xs" variant="default">
              Default
            </Button>
            <Button size="xs" variant="secondary">
              Secondary
            </Button>
            <Button size="xs" variant="outline">
              Outline
            </Button>
            <Button size="xs" variant="destructive">
              Destructive
            </Button>
            <Button size="xs" variant="ghost">
              Ghost
            </Button>
            <Button size="xs" variant="link">
              Link
            </Button>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-sm font-medium">Badge variants:</span>
            <Badge>Default</Badge>
            <Badge variant="secondary">Secondary</Badge>
            <Badge variant="outline">Outline</Badge>
            <Badge variant="destructive">Destructive</Badge>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-sm font-medium">Sizes:</span>
            <Button size="xs">XS</Button>
            <Button size="sm">SM</Button>
            <Button size="default">Default</Button>
            <Button size="lg">LG</Button>
          </div>
        </CardContent>
        <CardFooter className="flex justify-between">
          <span className="text-xs text-muted-foreground">
            Import from{" "}
            <code className="rounded bg-muted px-1 py-0.5 font-mono">
              @lms/ui/components/*
            </code>
          </span>
          <Button size="sm">Works</Button>
        </CardFooter>
      </Card>
    </div>
  );
}
