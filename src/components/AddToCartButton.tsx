"use client";

import { useState, useRef, useEffect } from "react";
import { useCart } from "@/hooks/useCart";
import { useTranslations } from "next-intl";
import styles from "./AddToCartButton.module.css";

const STATUS_MS = 3000;

export default function AddToCartButton({
  productId,
  productName,
}: {
  productId: number;
  productName: string;
}) {
  const t = useTranslations("Shop");
  const { add } = useCart();
  const [status, setStatus] = useState("");
  const timeoutRef = useRef<NodeJS.Timeout | null>(null);

  useEffect(() => {
    return () => {
      if (timeoutRef.current) {
        clearTimeout(timeoutRef.current);
      }
    };
  }, []);

  const handleClick = () => {
    if (timeoutRef.current) {
      clearTimeout(timeoutRef.current);
    }
    add(productId);
    setStatus(t("added", { name: productName }));
    timeoutRef.current = setTimeout(() => {
      setStatus("");
    }, STATUS_MS);
  };

  return (
    <div className={styles.wrap}>
      <button type="button" className={styles.button} onClick={handleClick}>
        {t("addToCart")}
      </button>
      <p className={styles.status} role="status" aria-live="polite">
        {status}
      </p>
    </div>
  );
}
