import { useState } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { queryClient, apiRequest } from "@/lib/queryClient";
import { authApiRequest } from "@/lib/auth";
import { useToast } from "@/hooks/use-toast";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Switch } from "@/components/ui/switch";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter, DialogDescription } from "@/components/ui/dialog";
import { Slider } from "@/components/ui/slider";
import {
  Shield, Plus, Trash2, Edit2, ChevronDown, ChevronUp,
  TrendingUp, Home, AlertTriangle, BarChart3, PieChart,
  Activity, Clock, Zap
} from "lucide-react";

const CATEGORY_LABELS: Record<string, string> = {
  all: "Todos",
  protection: "Protecao",
  fii: "FII",
  strategy: "Estrategia",
  portfolio: "Portfolio",
  technical: "Tecnico",
};

const PRIORITY_CONFIG: Record<number, { label: string; color: string }> = {
  1: { label: "Critico", color: "bg-red-500/20 text-red-400 border-red-500/30" },
  2: { label: "Alto", color: "bg-orange-500/20 text-orange-400 border-orange-500/30" },
  3: { label: "Medio", color: "bg-amber-500/20 text-amber-400 border-amber-500/30" },
  4: { label: "Baixo", color: "bg-slate-500/20 text-slate-400 border-slate-500/30" },
  5: { label: "Info", color: "bg-blue-500/20 text-blue-400 border-blue-500/30" },
};

const SCOPE_LABELS: Record<string, string> = {
  all_assets: "Todos",
  specific_asset: "Ativo",
  asset_type: "Tipo",
  sector: "Setor",
  portfolio: "Portfolio",
};

const ICON_MAP: Record<string, any> = {
  shield: Shield,
  "trending-up": TrendingUp,
  home: Home,
  "alert-triangle": AlertTriangle,
  "bar-chart": BarChart3,
  "pie-chart": PieChart,
  activity: Activity,
  clock: Clock,
};

const FIELD_LABELS: Record<string, string> = {
  current_price: "Preco Atual",
  average_price: "Preco Medio",
  return_pct: "Retorno (%)",
  price_change_1d_pct: "Variacao 1D (%)",
  price_change_7d_pct: "Variacao 7D (%)",
  price_change_30d_pct: "Variacao 30D (%)",
  dividend_yield: "Dividend Yield (%)",
  dividend_yield_monthly: "DY Mensal (%)",
  pe_ratio: "P/L",
  pvp_ratio: "P/VP",
  roe: "ROE (%)",
  rsi_14: "RSI (14)",
  volatility_30d: "Volatilidade 30D (%)",
  vacancia_pct: "Vacancia (%)",
  asset_weight_pct: "Peso na Carteira (%)",
  system_recommendation: "Recomendacao do Sistema",
  system_score: "Score do Sistema",
  holding_days: "Dias em Carteira",
  asset_type: "Tipo do Ativo",
};

const OPERATOR_LABELS: Record<string, string> = {
  ">": "maior que",
  ">=": "maior ou igual a",
  "<": "menor que",
  "<=": "menor ou igual a",
  "==": "igual a",
  "!=": "diferente de",
  between: "entre",
  in: "um de",
};

const ACTION_LABELS: Record<string, string> = {
  override_recommendation: "Sobrescrever Recomendacao",
  block_sell: "Bloquear Venda",
  block_buy: "Bloquear Compra",
  adjust_score: "Ajustar Score",
  adjust_pillar_weight: "Ajustar Peso do Pilar",
  send_alert: "Enviar Alerta",
  send_urgent_alert: "Alerta Urgente",
  add_note: "Adicionar Nota",
  tag_asset: "Taguear Ativo",
};

function naturalLanguageRule(rule: any): string {
  const cg = rule.conditionGroup || rule.condition_group;
  if (!cg?.conditions?.length) return "Regra sem condicoes definidas";

  const condParts = cg.conditions.map((c: any) => {
    const fieldLabel = FIELD_LABELS[c.field] || c.field;
    const opLabel = OPERATOR_LABELS[c.operator] || c.operator;
    return `${fieldLabel} ${opLabel} ${c.value}`;
  });

  const logic = cg.logic === "OR" ? " OU " : " E ";
  const condStr = condParts.join(logic);

  const acts = (rule.actions || []).map((a: any) => ACTION_LABELS[a.type] || a.type);
  const actStr = acts.join(", ");

  return `SE ${condStr}, ENTAO ${actStr}`;
}

export default function RulesPage() {
  const { toast } = useToast();
  const [showTemplates, setShowTemplates] = useState(true);
  const [categoryFilter, setCategoryFilter] = useState("all");
  const [templateModal, setTemplateModal] = useState<any>(null);
  const [advancedModal, setAdvancedModal] = useState(false);
  const [editingRule, setEditingRule] = useState<any>(null);

  const { data: rules = [], isLoading: rulesLoading } = useQuery<any[]>({
    queryKey: ["/api/v1/rules"],
    queryFn: async () => {
      const res = await authApiRequest("GET", "/api/v1/rules");
      return res.json();
    },
  });

  const { data: templates = [] } = useQuery<any[]>({
    queryKey: ["/api/v1/rules/templates"],
    queryFn: async () => {
      const res = await authApiRequest("GET", "/api/v1/rules/templates");
      return res.json();
    },
  });

  const toggleMutation = useMutation({
    mutationFn: async (id: string) => {
      await authApiRequest("PATCH", `/api/v1/rules/${id}/toggle`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/v1/rules"] });
    },
  });

  const deleteMutation = useMutation({
    mutationFn: async (id: string) => {
      await authApiRequest("DELETE", `/api/v1/rules/${id}`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/v1/rules"] });
      toast({ title: "Regra removida" });
    },
  });

  const activeCount = rules.filter((r: any) => r.isActive ?? r.is_active).length;
  const filteredTemplates = categoryFilter === "all" ? templates : templates.filter((t: any) => t.category === categoryFilter);

  return (
    <div className="p-6 lg:p-10 max-w-5xl mx-auto space-y-10">
      <div className="flex items-center justify-between flex-wrap gap-4">
        <div>
          <h1 className="text-2xl font-serif font-semibold text-foreground" data-testid="text-rules-title">Minhas Regras</h1>
          <p className="text-sm text-muted-foreground mt-1" data-testid="text-rules-count">
            {activeCount} regra{activeCount !== 1 ? "s" : ""} ativa{activeCount !== 1 ? "s" : ""}
          </p>
        </div>
        <Button
          onClick={() => setAdvancedModal(true)}
          className="gap-2"
          data-testid="button-create-rule"
        >
          <Plus className="w-4 h-4" /> Criar Regra
        </Button>
      </div>

      <section>
        <button
          className="flex items-center gap-2 text-sm font-medium text-muted-foreground uppercase tracking-wider mb-4"
          onClick={() => setShowTemplates(!showTemplates)}
          data-testid="button-toggle-templates"
        >
          {showTemplates ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
          Templates Prontos
        </button>

        {showTemplates && (
          <>
            <div className="flex gap-2 mb-4 flex-wrap" data-testid="template-category-filter">
              {Object.entries(CATEGORY_LABELS).map(([key, label]) => (
                <button
                  key={key}
                  className={`px-3 py-1 rounded-full text-xs font-medium transition-colors ${
                    categoryFilter === key
                      ? "bg-primary text-primary-foreground"
                      : "bg-card/50 text-muted-foreground hover:bg-card"
                  }`}
                  onClick={() => setCategoryFilter(key)}
                  data-testid={`filter-category-${key}`}
                >
                  {label}
                </button>
              ))}
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
              {filteredTemplates.map((template: any) => {
                const IconComp = ICON_MAP[template.icon] || Shield;
                return (
                  <div
                    key={template.templateId}
                    className="rounded-lg border border-border p-4 bg-card/30 hover:bg-card/50 transition-colors"
                    data-testid={`template-card-${template.templateId}`}
                  >
                    <div className="flex items-start gap-3 mb-3">
                      <div className="p-2 rounded-md bg-primary/10">
                        <IconComp className="w-4 h-4 text-primary" />
                      </div>
                      <div className="min-w-0 flex-1">
                        <p className="text-sm font-semibold text-foreground">{template.name}</p>
                        <p className="text-[11px] text-muted-foreground mt-0.5 line-clamp-2">{template.description}</p>
                      </div>
                    </div>
                    <div className="flex items-center justify-between">
                      <Badge variant="outline" className="text-[10px]">
                        {CATEGORY_LABELS[template.category] || template.category}
                      </Badge>
                      <Button
                        variant="ghost"
                        size="sm"
                        className="text-xs text-primary"
                        onClick={() => setTemplateModal(template)}
                        data-testid={`button-use-template-${template.templateId}`}
                      >
                        Usar
                      </Button>
                    </div>
                  </div>
                );
              })}
            </div>
          </>
        )}
      </section>

      <section className="space-y-4">
        <h2 className="text-sm font-medium text-muted-foreground uppercase tracking-wider">Regras Ativas</h2>
        {rulesLoading ? (
          <p className="text-sm text-muted-foreground py-4">Carregando regras...</p>
        ) : rules.length === 0 ? (
          <div className="rounded-lg border border-dashed border-border p-8 text-center" data-testid="empty-rules">
            <Shield className="w-8 h-8 text-muted-foreground mx-auto mb-3" />
            <p className="text-sm text-muted-foreground">Nenhuma regra criada ainda.</p>
            <p className="text-xs text-muted-foreground mt-1">Use os templates acima ou crie uma regra customizada.</p>
          </div>
        ) : (
          <div className="space-y-2">
            {rules.map((rule: any) => {
              const isActive = rule.isActive ?? rule.is_active;
              const priority = rule.priority || 3;
              const pConfig = PRIORITY_CONFIG[priority] || PRIORITY_CONFIG[3];
              const scope = rule.scope || "all_assets";
              const triggerCount = rule.triggerCount ?? rule.trigger_count ?? 0;
              const lastTriggered = rule.lastTriggeredAt ?? rule.last_triggered_at;

              return (
                <div
                  key={rule.id}
                  className={`rounded-lg border border-border p-4 transition-all ${
                    isActive ? "bg-card/30" : "bg-card/10 opacity-50"
                  }`}
                  data-testid={`rule-card-${rule.id}`}
                >
                  <div className="flex items-center gap-3">
                    <Switch
                      checked={isActive}
                      onCheckedChange={() => toggleMutation.mutate(rule.id)}
                      data-testid={`switch-rule-${rule.id}`}
                    />
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2 flex-wrap">
                        <p className="text-sm font-semibold text-foreground">{rule.name}</p>
                        <Badge variant="outline" className={`text-[10px] ${pConfig.color}`}>
                          {pConfig.label}
                        </Badge>
                        <Badge variant="outline" className="text-[10px]">
                          {SCOPE_LABELS[scope] || scope}
                          {rule.scopeFilter?.ticker && `: ${rule.scopeFilter.ticker}`}
                          {rule.scopeFilter?.asset_type && `: ${rule.scopeFilter.asset_type}`}
                          {(rule.scope_filter?.ticker) && `: ${rule.scope_filter.ticker}`}
                          {(rule.scope_filter?.asset_type) && `: ${rule.scope_filter.asset_type}`}
                        </Badge>
                      </div>
                      <p className="text-[11px] text-muted-foreground mt-1">
                        {naturalLanguageRule(rule)}
                      </p>
                      <p className="text-[10px] text-muted-foreground mt-1">
                        Ativada {triggerCount}x
                        {lastTriggered && ` · Ultima: ${timeAgo(lastTriggered)}`}
                      </p>
                    </div>
                    <div className="flex items-center gap-1">
                      <Button
                        variant="ghost"
                        size="icon"
                        className="w-8 h-8"
                        onClick={() => setEditingRule(rule)}
                        data-testid={`button-edit-rule-${rule.id}`}
                      >
                        <Edit2 className="w-3.5 h-3.5" />
                      </Button>
                      <Button
                        variant="ghost"
                        size="icon"
                        className="w-8 h-8 text-red-400 hover:text-red-300"
                        onClick={() => deleteMutation.mutate(rule.id)}
                        data-testid={`button-delete-rule-${rule.id}`}
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </Button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {templateModal && (
        <TemplateCustomizationModal
          template={templateModal}
          onClose={() => setTemplateModal(null)}
        />
      )}

      {advancedModal && (
        <AdvancedRuleBuilderModal
          onClose={() => setAdvancedModal(false)}
        />
      )}

      {editingRule && (
        <AdvancedRuleBuilderModal
          onClose={() => setEditingRule(null)}
          existingRule={editingRule}
        />
      )}
    </div>
  );
}

function timeAgo(dateStr: string): string {
  const diff = Date.now() - new Date(dateStr).getTime();
  const mins = Math.floor(diff / 60000);
  if (mins < 60) return `ha ${mins}min`;
  const hours = Math.floor(mins / 60);
  if (hours < 24) return `ha ${hours}h`;
  const days = Math.floor(hours / 24);
  return `ha ${days}d`;
}

function TemplateCustomizationModal({ template, onClose }: { template: any; onClose: () => void }) {
  const { toast } = useToast();
  const [customValues, setCustomValues] = useState<Record<string, any>>(() => {
    const defaults: Record<string, any> = {};
    for (const field of template.customizableFields || []) {
      defaults[field.field] = field.default;
    }
    return defaults;
  });

  const createMutation = useMutation({
    mutationFn: async () => {
      const res = await authApiRequest("POST", "/api/v1/rules/from-template", {
        templateId: template.templateId,
        customizations: customValues,
      });
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/v1/rules"] });
      toast({ title: "Regra criada a partir do template!" });
      onClose();
    },
    onError: (err: any) => {
      toast({ title: "Erro ao criar regra", description: err.message, variant: "destructive" });
    },
  });

  const previewConfig = JSON.parse(JSON.stringify(template.defaultConfig));
  for (const [field, value] of Object.entries(customValues)) {
    for (const cond of previewConfig.conditionGroup.conditions) {
      if (cond.field === field) cond.value = value;
    }
  }
  const previewText = naturalLanguageRule({ conditionGroup: previewConfig.conditionGroup, actions: previewConfig.actions });

  return (
    <Dialog open onOpenChange={onClose}>
      <DialogContent className="max-w-lg" data-testid="template-modal">
        <DialogHeader>
          <DialogTitle>{template.name}</DialogTitle>
          <DialogDescription>{template.description}</DialogDescription>
        </DialogHeader>

        <div className="space-y-5 py-4">
          {(template.customizableFields || []).map((field: any) => (
            <div key={field.field} className="space-y-2">
              <Label className="text-sm">{field.label}</Label>
              <div className="flex items-center gap-3">
                <Slider
                  value={[customValues[field.field] ?? field.default]}
                  min={field.min}
                  max={field.max}
                  step={field.step || 1}
                  onValueChange={([v]) => setCustomValues({ ...customValues, [field.field]: v })}
                  className="flex-1"
                  data-testid={`slider-${field.field}`}
                />
                <span className="text-sm font-mono font-medium text-foreground w-16 text-right" data-testid={`value-${field.field}`}>
                  {customValues[field.field]}
                </span>
              </div>
            </div>
          ))}

          <div className="rounded-md bg-muted/50 p-3">
            <p className="text-[10px] text-muted-foreground uppercase mb-1">Preview</p>
            <p className="text-xs text-foreground leading-relaxed" data-testid="text-rule-preview">
              {previewText}
            </p>
          </div>
        </div>

        <DialogFooter>
          <Button variant="ghost" onClick={onClose} data-testid="button-cancel-template">Cancelar</Button>
          <Button
            onClick={() => createMutation.mutate()}
            disabled={createMutation.isPending}
            data-testid="button-activate-template"
          >
            {createMutation.isPending ? "Criando..." : "Ativar Regra"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

const AVAILABLE_FIELDS = [
  { value: "return_pct", label: "Retorno (%)" },
  { value: "current_price", label: "Preco Atual" },
  { value: "average_price", label: "Preco Medio" },
  { value: "dividend_yield", label: "Dividend Yield (%)" },
  { value: "dividend_yield_monthly", label: "DY Mensal (%)" },
  { value: "pe_ratio", label: "P/L" },
  { value: "roe", label: "ROE (%)" },
  { value: "rsi_14", label: "RSI (14)" },
  { value: "volatility_30d", label: "Volatilidade 30D (%)" },
  { value: "vacancia_pct", label: "Vacancia (%)" },
  { value: "asset_weight_pct", label: "Peso na Carteira (%)" },
  { value: "system_recommendation", label: "Recomendacao do Sistema" },
  { value: "system_score", label: "Score do Sistema" },
  { value: "holding_days", label: "Dias em Carteira" },
  { value: "asset_type", label: "Tipo do Ativo" },
];

const AVAILABLE_OPERATORS = [
  { value: ">", label: "maior que (>)" },
  { value: ">=", label: "maior ou igual (>=)" },
  { value: "<", label: "menor que (<)" },
  { value: "<=", label: "menor ou igual (<=)" },
  { value: "==", label: "igual a (==)" },
  { value: "!=", label: "diferente de (!=)" },
];

const AVAILABLE_ACTIONS = [
  { value: "override_recommendation", label: "Sobrescrever Recomendacao" },
  { value: "block_sell", label: "Bloquear Venda" },
  { value: "block_buy", label: "Bloquear Compra" },
  { value: "adjust_score", label: "Ajustar Score" },
  { value: "send_alert", label: "Enviar Alerta" },
  { value: "send_urgent_alert", label: "Alerta Urgente" },
  { value: "add_note", label: "Adicionar Nota" },
  { value: "tag_asset", label: "Taguear Ativo" },
];

function AdvancedRuleBuilderModal({ onClose, existingRule }: { onClose: () => void; existingRule?: any }) {
  const { toast } = useToast();
  const isEditing = !!existingRule;

  const [name, setName] = useState(existingRule?.name || "");
  const [description, setDescription] = useState(existingRule?.description || "");
  const [priority, setPriority] = useState<string>(String(existingRule?.priority || 3));
  const [scope, setScope] = useState(existingRule?.scope || "all_assets");
  const [scopeFilter, setScopeFilter] = useState<Record<string, any>>(
    existingRule?.scopeFilter || existingRule?.scope_filter || {}
  );
  const [logic, setLogic] = useState<string>(
    (existingRule?.conditionGroup || existingRule?.condition_group)?.logic || "AND"
  );
  const [conditions, setConditions] = useState<Array<{ field: string; operator: string; value: string }>>(
    () => {
      const cg = existingRule?.conditionGroup || existingRule?.condition_group;
      if (cg?.conditions?.length) {
        return cg.conditions.map((c: any) => ({
          field: c.field || "return_pct",
          operator: c.operator || ">=",
          value: String(c.value ?? ""),
        }));
      }
      return [{ field: "return_pct", operator: ">=", value: "" }];
    }
  );
  const [actions, setActions] = useState<Array<{ type: string; params: Record<string, any> }>>(
    () => {
      if (existingRule?.actions?.length) {
        return existingRule.actions.map((a: any) => ({ type: a.type, params: { ...a.params } }));
      }
      return [{ type: "send_alert", params: { message: "" } }];
    }
  );

  const createMutation = useMutation({
    mutationFn: async () => {
      const body = {
        name,
        description,
        priority: Number(priority),
        scope,
        scopeFilter,
        conditionGroup: {
          logic,
          conditions: conditions.map((c) => ({
            field: c.field,
            operator: c.operator,
            value: isNaN(Number(c.value)) ? c.value : Number(c.value),
          })),
        },
        actions,
      };
      if (isEditing) {
        await authApiRequest("PUT", `/api/v1/rules/${existingRule.id}`, body);
      } else {
        await authApiRequest("POST", "/api/v1/rules", body);
      }
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/v1/rules"] });
      toast({ title: isEditing ? "Regra atualizada!" : "Regra criada!" });
      onClose();
    },
    onError: (err: any) => {
      toast({ title: "Erro", description: err.message, variant: "destructive" });
    },
  });

  const previewText = naturalLanguageRule({
    conditionGroup: {
      logic,
      conditions: conditions.map((c) => ({
        field: c.field,
        operator: c.operator,
        value: isNaN(Number(c.value)) ? c.value : Number(c.value),
      })),
    },
    actions,
  });

  return (
    <Dialog open onOpenChange={onClose}>
      <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto" data-testid="advanced-rule-modal">
        <DialogHeader>
          <DialogTitle>{isEditing ? "Editar Regra" : "Criar Regra"}</DialogTitle>
          <DialogDescription>Configure as condicoes e acoes da sua regra personalizada.</DialogDescription>
        </DialogHeader>

        <div className="space-y-6 py-4">
          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <Label className="text-xs">Nome</Label>
              <Input
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Nome da regra"
                data-testid="input-rule-name"
              />
            </div>
            <div className="space-y-1.5">
              <Label className="text-xs">Prioridade</Label>
              <Select value={priority} onValueChange={setPriority}>
                <SelectTrigger data-testid="select-priority">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="1">Critico</SelectItem>
                  <SelectItem value="2">Alto</SelectItem>
                  <SelectItem value="3">Medio</SelectItem>
                  <SelectItem value="4">Baixo</SelectItem>
                  <SelectItem value="5">Informativo</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>

          <div className="space-y-1.5">
            <Label className="text-xs">Descricao (opcional)</Label>
            <Input
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Descricao da regra"
              data-testid="input-rule-description"
            />
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <Label className="text-xs">Escopo</Label>
              <Select value={scope} onValueChange={setScope}>
                <SelectTrigger data-testid="select-scope">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all_assets">Todos os ativos</SelectItem>
                  <SelectItem value="asset_type">Por tipo de ativo</SelectItem>
                  <SelectItem value="specific_asset">Ativo especifico</SelectItem>
                  <SelectItem value="sector">Por setor</SelectItem>
                  <SelectItem value="portfolio">Portfolio</SelectItem>
                </SelectContent>
              </Select>
            </div>
            {scope === "asset_type" && (
              <div className="space-y-1.5">
                <Label className="text-xs">Tipo</Label>
                <Select
                  value={scopeFilter.asset_type || ""}
                  onValueChange={(v) => setScopeFilter({ asset_type: v })}
                >
                  <SelectTrigger data-testid="select-asset-type">
                    <SelectValue placeholder="Selecione" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="ACAO_BR">Acao BR</SelectItem>
                    <SelectItem value="ACAO_US">Acao US</SelectItem>
                    <SelectItem value="FII">FII</SelectItem>
                    <SelectItem value="CRIPTO">Cripto</SelectItem>
                    <SelectItem value="RENDA_FIXA">Renda Fixa</SelectItem>
                    <SelectItem value="ETF">ETF</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            )}
            {scope === "specific_asset" && (
              <div className="space-y-1.5">
                <Label className="text-xs">Ticker</Label>
                <Input
                  value={scopeFilter.ticker || ""}
                  onChange={(e) => setScopeFilter({ ticker: e.target.value })}
                  placeholder="Ex: PETR4.SA"
                  data-testid="input-scope-ticker"
                />
              </div>
            )}
          </div>

          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <Label className="text-xs uppercase tracking-wider text-muted-foreground">SE (Condicoes)</Label>
              <Select value={logic} onValueChange={setLogic}>
                <SelectTrigger className="w-20 h-7 text-xs" data-testid="select-logic">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="AND">E</SelectItem>
                  <SelectItem value="OR">OU</SelectItem>
                </SelectContent>
              </Select>
            </div>
            {conditions.map((cond, i) => (
              <div key={i} className="flex items-center gap-2" data-testid={`condition-row-${i}`}>
                <Select value={cond.field} onValueChange={(v) => {
                  const c = [...conditions]; c[i].field = v; setConditions(c);
                }}>
                  <SelectTrigger className="w-44 text-xs" data-testid={`select-field-${i}`}>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {AVAILABLE_FIELDS.map((f) => (
                      <SelectItem key={f.value} value={f.value}>{f.label}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                <Select value={cond.operator} onValueChange={(v) => {
                  const c = [...conditions]; c[i].operator = v; setConditions(c);
                }}>
                  <SelectTrigger className="w-36 text-xs" data-testid={`select-operator-${i}`}>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {AVAILABLE_OPERATORS.map((o) => (
                      <SelectItem key={o.value} value={o.value}>{o.label}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                <Input
                  value={cond.value}
                  onChange={(e) => {
                    const c = [...conditions]; c[i].value = e.target.value; setConditions(c);
                  }}
                  className="w-24 text-xs"
                  placeholder="Valor"
                  data-testid={`input-value-${i}`}
                />
                {conditions.length > 1 && (
                  <Button
                    variant="ghost"
                    size="icon"
                    className="w-7 h-7"
                    onClick={() => setConditions(conditions.filter((_, j) => j !== i))}
                    data-testid={`button-remove-condition-${i}`}
                  >
                    <Trash2 className="w-3 h-3" />
                  </Button>
                )}
              </div>
            ))}
            <Button
              variant="ghost"
              size="sm"
              className="text-xs text-primary"
              onClick={() => setConditions([...conditions, { field: "return_pct", operator: ">=", value: "" }])}
              data-testid="button-add-condition"
            >
              + Adicionar Condicao
            </Button>
          </div>

          <div className="space-y-3">
            <Label className="text-xs uppercase tracking-wider text-muted-foreground">ENTAO (Acoes)</Label>
            {actions.map((action, i) => (
              <div key={i} className="space-y-2 rounded-md border border-border p-3" data-testid={`action-row-${i}`}>
                <div className="flex items-center gap-2">
                  <Select value={action.type} onValueChange={(v) => {
                    const a = [...actions]; a[i] = { type: v, params: {} }; setActions(a);
                  }}>
                    <SelectTrigger className="text-xs" data-testid={`select-action-type-${i}`}>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {AVAILABLE_ACTIONS.map((a) => (
                        <SelectItem key={a.value} value={a.value}>{a.label}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  {actions.length > 1 && (
                    <Button
                      variant="ghost"
                      size="icon"
                      className="w-7 h-7"
                      onClick={() => setActions(actions.filter((_, j) => j !== i))}
                      data-testid={`button-remove-action-${i}`}
                    >
                      <Trash2 className="w-3 h-3" />
                    </Button>
                  )}
                </div>
                <ActionParamsEditor action={action} onChange={(params) => {
                  const a = [...actions]; a[i].params = params; setActions(a);
                }} />
              </div>
            ))}
            <Button
              variant="ghost"
              size="sm"
              className="text-xs text-primary"
              onClick={() => setActions([...actions, { type: "send_alert", params: { message: "" } }])}
              data-testid="button-add-action"
            >
              + Adicionar Acao
            </Button>
          </div>

          <div className="rounded-md bg-muted/50 p-3">
            <p className="text-[10px] text-muted-foreground uppercase mb-1">Preview</p>
            <p className="text-xs text-foreground leading-relaxed" data-testid="text-advanced-preview">
              {previewText}
            </p>
          </div>
        </div>

        <DialogFooter>
          <Button variant="ghost" onClick={onClose} data-testid="button-cancel-rule">Cancelar</Button>
          <Button
            onClick={() => createMutation.mutate()}
            disabled={!name || conditions.some((c) => !c.value) || createMutation.isPending}
            data-testid="button-save-rule"
          >
            {createMutation.isPending ? "Salvando..." : isEditing ? "Salvar Alteracoes" : "Criar Regra"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function ActionParamsEditor({ action, onChange }: { action: { type: string; params: Record<string, any> }; onChange: (params: Record<string, any>) => void }) {
  switch (action.type) {
    case "override_recommendation":
      return (
        <Select value={action.params.recommendation || ""} onValueChange={(v) => onChange({ recommendation: v })}>
          <SelectTrigger className="text-xs" data-testid="select-override-rec">
            <SelectValue placeholder="Selecione recomendacao" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="MANTER">MANTER</SelectItem>
            <SelectItem value="RETIRAR">RETIRAR</SelectItem>
            <SelectItem value="REBALANCEAR">REBALANCEAR</SelectItem>
          </SelectContent>
        </Select>
      );
    case "adjust_score":
      return (
        <Input
          type="number"
          value={action.params.delta || ""}
          onChange={(e) => onChange({ delta: Number(e.target.value) })}
          placeholder="Delta (ex: -10 ou +15)"
          className="text-xs"
          data-testid="input-score-delta"
        />
      );
    case "send_alert":
    case "send_urgent_alert":
      return (
        <Input
          value={action.params.message || ""}
          onChange={(e) => onChange({ message: e.target.value })}
          placeholder="Mensagem do alerta (use {ticker}, {return_pct}...)"
          className="text-xs"
          data-testid="input-alert-message"
        />
      );
    case "add_note":
      return (
        <Input
          value={action.params.note || ""}
          onChange={(e) => onChange({ note: e.target.value })}
          placeholder="Texto da nota"
          className="text-xs"
          data-testid="input-note-text"
        />
      );
    case "tag_asset":
      return (
        <div className="flex gap-2">
          <Input
            value={action.params.tag || ""}
            onChange={(e) => onChange({ ...action.params, tag: e.target.value })}
            placeholder="Nome da tag"
            className="text-xs flex-1"
            data-testid="input-tag-name"
          />
          <Input
            value={action.params.color || "#C8FF73"}
            onChange={(e) => onChange({ ...action.params, color: e.target.value })}
            placeholder="Cor"
            className="text-xs w-24"
            data-testid="input-tag-color"
          />
        </div>
      );
    case "adjust_pillar_weight":
      return (
        <div className="flex gap-2">
          <Select value={action.params.pillar || ""} onValueChange={(v) => onChange({ ...action.params, pillar: v })}>
            <SelectTrigger className="text-xs flex-1" data-testid="select-pillar">
              <SelectValue placeholder="Pilar" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="technical">Tecnico</SelectItem>
              <SelectItem value="fundamental">Fundamentalista</SelectItem>
              <SelectItem value="sentiment">Sentimento</SelectItem>
              <SelectItem value="macro">Macro</SelectItem>
            </SelectContent>
          </Select>
          <Input
            type="number"
            value={action.params.new_weight || ""}
            onChange={(e) => onChange({ ...action.params, new_weight: Number(e.target.value) })}
            placeholder="Peso (0-1)"
            className="text-xs w-24"
            step="0.05"
            min="0"
            max="1"
            data-testid="input-pillar-weight"
          />
        </div>
      );
    default:
      return null;
  }
}
