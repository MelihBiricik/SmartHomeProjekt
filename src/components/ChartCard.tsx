"use client";

import type { ReactNode } from "react";
import styles from "./ReadingsLayout.module.css";

interface ChartCardProps {
  title: string;
  subtitle: string;
  children: ReactNode;
}

export function ChartCard({ title, subtitle, children }: ChartCardProps) {
  return (
    <section className={styles.card}>
      <h2>{title}</h2>
      <div className={styles.unit}>{subtitle}</div>
      {children}
    </section>
  );
}
