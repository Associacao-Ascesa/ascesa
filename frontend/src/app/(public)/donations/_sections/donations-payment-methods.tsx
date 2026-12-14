'use client'

import { GripVertical, Plus } from 'lucide-react'
import { useState } from 'react'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader } from '@/components/ui/card'
import { EmptyState } from '@/components/empty-state'
import { usePaymentMethods, usePaymentMethodMutations, paymentMethodQueryOptions } from '@/hooks/payment-methods/queries'
import { Skeleton } from '@/components/ui/skeleton'
import { AdminSheet } from '@/components/admin/admin-sheet'
import { PaymentMethodForm } from '@/components/admin/forms/payment-method-form'
import { DeleteDialog } from '@/components/delete-dialog'
import { SortableList, SortableItem } from '@/components/sortable-list'
import { useReorder } from '@/hooks/use-reorder'
import { useQuery } from '@tanstack/react-query'
import { PaymentMethodCard } from './payment-method-card'
import { QrCodeDialog } from './qr-code-dialog'
import type { MethodItem } from './payment-method-card'
import type { PixPayloadData } from '@/lib/pix-payload'

const EMPTY_METHODS: MethodItem[] = []

export function DonationsPaymentMethods({ isAuthenticated }: { isAuthenticated?: boolean }) {
  const { data: methodsData, isLoading } = usePaymentMethods()
  // Referência estável durante loading: `data ?? []` inline criaria um array
  // novo a cada render e colocaria o useReorder em loop infinito.
  const methods: MethodItem[] = methodsData?.data ?? EMPTY_METHODS
  const { remove, reorder: reorderMutation, isPending: isMethodPending } = usePaymentMethodMutations()
  const { optimisticItems, reorder, setOptimisticItems } = useReorder(methods, { field: 'order' })
  const [qrcodeConfig, setQrcodeConfig] = useState<PixPayloadData | null>(null)
  const [sheetOpen, setSheetOpen] = useState(false)
  const [editingMethodId, setEditingMethodId] = useState<string | null>(null)
  const [deletingMethodId, setDeletingMethodId] = useState<string | null>(null)

  const { data: editingMethodData } = useQuery(
    paymentMethodQueryOptions(editingMethodId ?? undefined)
  )

  function handleNewMethod() {
    setEditingMethodId(null)
    setSheetOpen(true)
  }

  function handleEditMethod(id: string) {
    setEditingMethodId(id)
    setSheetOpen(true)
  }

  function handleMethodSheetClose() {
    setSheetOpen(false)
    setEditingMethodId(null)
  }

  function handleReorder(activeIndex: number, overIndex: number) {
    const reordered = reorder(activeIndex, overIndex)
    if (!reordered) return

    const items = reordered.map((item, i) => ({ id: item.id, order: i }))
    reorderMutation.mutate(items, {
      onError: () => setOptimisticItems(methods),
    })
  }

  return (
    <>
      {isLoading ? (
        <div className="grid gap-8 md:grid-cols-2 lg:grid-cols-3">
          {Array.from({ length: 3 }).map((_, i) => (
            <Card key={i} className="h-full">
              <CardHeader>
                <Skeleton className="h-12 w-12 rounded-lg mb-3" />
                <Skeleton className="h-6 w-32" />
                <Skeleton className="h-4 w-48 mt-2" />
              </CardHeader>
              <CardContent>
                <Skeleton className="h-16 w-full" />
              </CardContent>
            </Card>
          ))}
        </div>
      ) : (
        <div>
          {isAuthenticated && (
            <div className="flex items-center justify-between mb-6">
              <p className="text-xs text-muted-foreground">
                {optimisticItems.length > 1 ? 'Arraste pelo ícone para reordenar' : ''}
              </p>
              <Button size="sm" onClick={handleNewMethod}>
                <Plus className="h-4 w-4 mr-2" />
                Adicionar
              </Button>
            </div>
          )}

          {optimisticItems.length > 0 ? (
            isAuthenticated ? (
              <SortableList items={optimisticItems} onReorder={handleReorder}>
                <div className="grid gap-8 md:grid-cols-2 lg:grid-cols-3">
                  {optimisticItems.map((method) => (
                    <SortableItem key={method.id} id={method.id} className="h-full">
                      {({ attributes, listeners, isDragging }) => (
                        <PaymentMethodCard
                          method={method}
                          isAuthenticated={isAuthenticated}
                          onEdit={handleEditMethod}
                          onDelete={(id) => setDeletingMethodId(id)}
                          onShowQrCode={setQrcodeConfig}
                          isDragging={isDragging}
                          dragHandle={
                            <button
                              {...attributes}
                              {...listeners}
                              aria-label={`Reordenar ${method.label}`}
                              className="cursor-grab active:cursor-grabbing touch-none flex items-center justify-center h-8 w-8 rounded-md bg-background/95 backdrop-blur shadow-sm border hover:bg-muted"
                            >
                              <GripVertical className="h-4 w-4 text-muted-foreground" />
                            </button>
                          }
                        />
                      )}
                    </SortableItem>
                  ))}
                </div>
              </SortableList>
            ) : (
              <div className="grid gap-8 md:grid-cols-2 lg:grid-cols-3">
                {optimisticItems.map((method) => (
                  <PaymentMethodCard
                    key={method.id}
                    method={method}
                    isAuthenticated={isAuthenticated}
                    onEdit={handleEditMethod}
                    onDelete={(id) => setDeletingMethodId(id)}
                    onShowQrCode={setQrcodeConfig}
                  />
                ))}
              </div>
            )
          ) : (
            <EmptyState title="Nenhuma forma de doação disponível no momento." />
          )}
        </div>
      )}

      <QrCodeDialog pixConfig={qrcodeConfig} onOpenChange={() => setQrcodeConfig(null)} />

      {isAuthenticated && (
        <AdminSheet
          open={sheetOpen}
          onClose={handleMethodSheetClose}
          title={editingMethodId ? 'Editar método' : 'Novo método'}
        >
          <PaymentMethodForm
            method={editingMethodId ? (editingMethodData as Record<string, unknown> | undefined) : undefined}
            onSuccess={handleMethodSheetClose}
            onCancel={handleMethodSheetClose}
          />
        </AdminSheet>
      )}

      {isAuthenticated && (
        <DeleteDialog
          open={!!deletingMethodId}
          onClose={() => setDeletingMethodId(null)}
          onConfirm={() => {
            if (deletingMethodId)
              remove.mutate(deletingMethodId, { onSuccess: () => setDeletingMethodId(null) })
          }}
          isPending={isMethodPending}
          entity="método de pagamento"
        />
      )}
    </>
  )
}
