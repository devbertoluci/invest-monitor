import { useState, useEffect } from "react";
import { useLocation } from "wouter";
import { Command, CommandDialog, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList } from "@/components/ui/command";
import {
  LayoutDashboard,
  Briefcase,
  TrendingUp,
  Bell,
  Settings,
  Search,
} from "lucide-react";

const actions = [
  { label: "Dashboard", icon: LayoutDashboard, path: "/dashboard", group: "Navegacao" },
  { label: "Carteiras", icon: Briefcase, path: "/portfolios", group: "Navegacao" },
  { label: "Recomendacoes", icon: TrendingUp, path: "/recommendations", group: "Navegacao" },
  { label: "Alertas", icon: Bell, path: "/alerts", group: "Navegacao" },
  { label: "Configuracoes", icon: Settings, path: "/settings", group: "Navegacao" },
];

export function CommandPalette() {
  const [open, setOpen] = useState(false);
  const [, navigate] = useLocation();

  useEffect(() => {
    const down = (e: KeyboardEvent) => {
      if (e.key === "k" && (e.metaKey || e.ctrlKey)) {
        e.preventDefault();
        setOpen((o) => !o);
      }
    };
    document.addEventListener("keydown", down);
    return () => document.removeEventListener("keydown", down);
  }, []);

  const handleSelect = (path: string) => {
    setOpen(false);
    navigate(path);
  };

  return (
    <>
      <button
        onClick={() => setOpen(true)}
        className="flex items-center gap-2 px-3 py-1.5 text-xs text-muted-foreground bg-muted/50 border border-border rounded-md hover:bg-muted transition-colors"
        data-testid="button-command-palette"
      >
        <Search className="w-3.5 h-3.5" />
        <span>Buscar...</span>
        <kbd className="ml-2 text-[10px] font-mono bg-background px-1.5 py-0.5 rounded border border-border">
          ⌘K
        </kbd>
      </button>

      <CommandDialog open={open} onOpenChange={setOpen}>
        <CommandInput placeholder="Buscar paginas, ativos, acoes..." data-testid="input-command-search" />
        <CommandList>
          <CommandEmpty>Nenhum resultado encontrado.</CommandEmpty>
          <CommandGroup heading="Navegacao">
            {actions.map((action) => (
              <CommandItem
                key={action.path}
                onSelect={() => handleSelect(action.path)}
                data-testid={`command-item-${action.label.toLowerCase()}`}
              >
                <action.icon className="mr-2 h-4 w-4 text-muted-foreground" />
                <span>{action.label}</span>
              </CommandItem>
            ))}
          </CommandGroup>
        </CommandList>
      </CommandDialog>
    </>
  );
}
