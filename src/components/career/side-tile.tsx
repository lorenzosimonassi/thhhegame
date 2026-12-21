"use client";

import { useState } from "react";

import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import type { CareerAction, CareerState } from "@/game/types";
import { cn } from "@/lib/utils";

import { AttributesContent, attributeTrend } from "./attributes-tile";
import { RelationsContent } from "./relations-tile";

const trigger =
  "h-auto flex-none rounded-none border-0 border-b-3 border-transparent px-0 pb-1 font-display text-xl tracking-[0.04em] text-ash uppercase after:hidden hover:text-cream data-active:border-primary data-active:bg-transparent data-active:text-cream dark:data-active:border-primary dark:data-active:bg-transparent";

/** Atributos e relações dividem o bloco da esquerda, em abas. */
export function SideTile({ career, onAction }: { career: CareerState; onAction: (action: CareerAction) => void }) {
  const [tab, setTab] = useState<"attrs" | "relations">("attrs");
  const trend = attributeTrend(career);
  const relations = career.friends.length + career.enemies.length;

  return (
    <section className="flex min-w-0 flex-col border-2 border-[#2a2a2a] bg-[#151515] p-3.5 shadow-[6px_6px_0_black] lg:min-h-0 lg:[grid-area:side]">
      <Tabs
        value={tab}
        onValueChange={(v) => setTab(v as typeof tab)}
        className="flex min-h-0 flex-1 flex-col gap-3"
      >
        <div className="flex items-end justify-between gap-3">
          <TabsList variant="line" className="h-auto gap-4 p-0">
            <TabsTrigger value="attrs" className={trigger}>
              Atributos
            </TabsTrigger>
            <TabsTrigger value="relations" className={trigger}>
              Relações
              {relations > 0 && (
                <span className="ml-1 bg-primary px-1.5 font-mono text-base leading-tight text-primary-foreground">
                  {relations}
                </span>
              )}
            </TabsTrigger>
          </TabsList>
        </div>
        <TabsContent value="attrs" className="relative flex min-h-0 flex-col">
          <span className={cn("absolute top-0 right-0 z-10 font-mono text-lg whitespace-nowrap", trend.className)}>
            {trend.text}
          </span>
          <AttributesContent career={career} />
        </TabsContent>
        <TabsContent value="relations" className="min-h-0 overflow-y-auto">
          <RelationsContent career={career} onAction={onAction} />
        </TabsContent>
      </Tabs>
    </section>
  );
}
