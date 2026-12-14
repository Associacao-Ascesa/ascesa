'use client'

import { Check, Copy } from 'lucide-react'
import { useState } from 'react'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { QRCode, QRCodeSvg } from '@/components/ui/qr-code'
import { buildPixPayload, type PixPayloadData } from '@/lib/pix-payload'

type QrCodeDialogProps = {
  pixConfig: PixPayloadData | null
  onOpenChange: (open: boolean) => void
}

export function QrCodeDialog({ pixConfig, onOpenChange }: QrCodeDialogProps) {
  const [copied, setCopied] = useState(false)

  // QR estático: o payload carrega a chave e o recebedor, sem valor.
  let payload: string | null = null
  if (pixConfig) {
    try {
      payload = buildPixPayload(pixConfig)
    } catch {
      payload = null
    }
  }

  function handleCopy() {
    if (!payload) return
    navigator.clipboard.writeText(payload)
    setCopied(true)
    setTimeout(() => setCopied(false), 2000)
  }

  return (
    <Dialog open={!!pixConfig} onOpenChange={(open) => !open && onOpenChange(false)}>
      <DialogContent className="sm:max-w-sm">
        <DialogHeader>
          <DialogTitle>QR Code PIX</DialogTitle>
          <DialogDescription>
            Abra o app do seu banco, escaneie o código e informe o valor da doação.
          </DialogDescription>
        </DialogHeader>

        {payload ? (
          <>
            <figure className="flex justify-center p-2">
              <QRCode value={payload} size={224}>
                <QRCodeSvg />
              </QRCode>
            </figure>
            <code
              data-testid="pix-payload"
              className="block break-all rounded-md bg-muted/50 p-3 font-mono text-[11px] leading-relaxed text-muted-foreground"
            >
              {payload}
            </code>
            <Button variant="outline" className="w-full" onClick={handleCopy}>
              {copied ? (
                <>
                  <Check className="h-4 w-4 mr-2" />
                  Código copiado!
                </>
              ) : (
                <>
                  <Copy className="h-4 w-4 mr-2" />
                  Copiar código PIX
                </>
              )}
            </Button>
            <p className="text-sm text-muted-foreground text-center">
              O valor é definido por você no app do banco.
            </p>
          </>
        ) : (
          <p className="text-sm text-muted-foreground text-center">
            Não foi possível gerar o QR Code desta chave. Verifique o cadastro do método PIX.
          </p>
        )}
      </DialogContent>
    </Dialog>
  )
}
