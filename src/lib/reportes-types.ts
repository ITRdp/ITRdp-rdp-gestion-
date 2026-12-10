export type ReportesSnapshot = {
  generated_at: string;
  today: string;
  thresholds: { urgente_max: number; atencion_max: number };
  resumen: {
    periodo_from: string;
    periodo_to: string;
    activos: number;
    cerrados_periodo: number;
    abiertos_periodo: number;
    cerrados_a_tiempo: number;
    cerrados_con_plazo: number;
    pct_a_tiempo: number | null;
    vencidos_activos: number;
    urgentes_activos: number;
    reaperturas_periodo: number;
  };
  evolucion_mensual: { month: string; abiertos: number; cerrados: number }[];
  por_estado: { status: string; n: number }[];
  actuaciones_lun_vie: { dow: number; n: number }[];
  por_semaforo: { level: string; n: number }[];
  eficiencia_por_tipo: {
    matter_type: string;
    activos: number;
    avg_age_business_days: number | null;
    cerrados_a_tiempo: number;
    cerrados_con_plazo: number;
    pct_a_tiempo: number | null;
  }[];
  calidad: {
    tasa_cierre: number | null;
    tasa_vencimiento: number | null;
    reaperturas: number;
    avg_age_activos: number | null;
  };
};

export const DOW_LABELS: Record<number, string> = {
  1: "Lun",
  2: "Mar",
  3: "Mié",
  4: "Jue",
  5: "Vie",
};
