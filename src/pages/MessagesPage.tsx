import { useEffect, useRef, useState, type FormEvent } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { MessageSquare, Plus, Send, Store, User } from 'lucide-react'
import { ApiError } from '@/api/client'
import { catalogApi, chatApi } from '@/api/services'
import {
  Button,
  EmptyState,
  ErrorState,
  FormField,
  Input,
  Modal,
} from '@/components/ui/Primitives'
import { useAuth } from '@/context/AuthContext'
import { useToast } from '@/context/ToastContext'
import { formatDateTime } from '@/lib/format'
import type { ChatConversationSummary } from '@/types/api'

function getCounterpartLabel(
  conv: ChatConversationSummary,
  currentSellerId?: number
): { name: string; role: 'Vendedor' | 'Comprador' } {
  const isSellerInConv = currentSellerId !== undefined && conv.seller_id === currentSellerId
  if (isSellerInConv) {
    const buyerName = [conv.buyer_first_name, conv.buyer_last_name].filter(Boolean).join(' ').trim()
    return { name: buyerName || `Comprador #${conv.buyer_user_id}`, role: 'Comprador' }
  }
  const sellerName = [conv.seller_first_name, conv.seller_last_name]
    .filter(Boolean)
    .join(' ')
    .trim()
  return { name: sellerName || `Tienda #${conv.seller_id}`, role: 'Vendedor' }
}

export function MessagesPage({ embedded = false }: { embedded?: boolean }) {
  const [searchParams, setSearchParams] = useSearchParams()
  const { user } = useAuth()
  const toast = useToast()
  const queryClient = useQueryClient()

  const activeConvId = searchParams.get('c') ?? ''
  const [draft, setDraft] = useState('')
  const [newChatOpen, setNewChatOpen] = useState(false)
  const [manualSellerId, setManualSellerId] = useState('')
  const messagesContainerRef = useRef<HTMLDivElement | null>(null)

  const catalogQuery = useQuery({
    queryKey: ['products', { page: 1, limit: 50 }],
    queryFn: () => catalogApi.getProducts({ page: 1, limit: 50 }),
    enabled: newChatOpen && !embedded,
  })

  const createConvMutation = useMutation({
    mutationFn: chatApi.createOrGetConversation,
    onSuccess: (conv) => {
      void queryClient.invalidateQueries({ queryKey: ['chat', 'conversations'] })
      setNewChatOpen(false)
      setManualSellerId('')
      setSearchParams({ c: conv.public_id })
    },
    onError: (err) => {
      toast.error(
        'No se pudo iniciar la conversación',
        err instanceof ApiError ? err.message : 'Verifica el vendedor seleccionado.'
      )
    },
  })

  const conversationsQuery = useQuery({
    queryKey: ['chat', 'conversations'],
    queryFn: chatApi.listConversations,
    refetchInterval: 8000,
  })

  const conversations = conversationsQuery.data ?? []

  // Auto-select first conversation on desktop when none selected
  useEffect(() => {
    if (!activeConvId && conversations.length > 0) {
      setSearchParams({ c: conversations[0].conversation_id }, { replace: true })
    }
  }, [activeConvId, conversations, setSearchParams])

  const messagesQuery = useQuery({
    queryKey: ['chat', 'messages', activeConvId],
    queryFn: () => chatApi.listMessages(activeConvId, 50),
    enabled: Boolean(activeConvId),
    refetchInterval: 4000,
  })

  const markReadMutation = useMutation({
    mutationFn: (convId: string) => chatApi.markRead(convId),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['chat', 'conversations'] })
    },
  })

  const activeConversation = conversations.find((c) => c.conversation_id === activeConvId) ?? null
  const messages = messagesQuery.data?.messages ?? []

  // Mark messages as read when opening a conversation with unread messages
  useEffect(() => {
    if (activeConversation && activeConversation.unread_count > 0) {
      markReadMutation.mutate(activeConversation.conversation_id)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeConversation?.conversation_id, activeConversation?.unread_count])

  // Auto-scroll ONLY inside the messages container (never scrolls the whole page)
  useEffect(() => {
    const el = messagesContainerRef.current
    if (!el) return
    el.scrollTo({ top: el.scrollHeight, behavior: 'smooth' })
  }, [messages.length, activeConvId])

  const sendMutation = useMutation({
    mutationFn: ({ convId, body }: { convId: string; body: string }) =>
      chatApi.sendMessage(convId, { body }),
    onSuccess: () => {
      setDraft('')
      void queryClient.invalidateQueries({ queryKey: ['chat', 'messages', activeConvId] })
      void queryClient.invalidateQueries({ queryKey: ['chat', 'conversations'] })
    },
    onError: (err) => {
      toast.error(
        'No se pudo enviar el mensaje',
        err instanceof ApiError ? err.message : 'Intenta nuevamente.'
      )
    },
  })

  const handleSend = (e: FormEvent) => {
    e.preventDefault()
    const text = draft.trim()
    if (!text || !activeConvId) return
    sendMutation.mutate({ convId: activeConvId, body: text })
  }

  const mySellerId = user?.seller_info?.seller_id

  const availableSellers = Array.from(
    new Map(
      (catalogQuery.data?.data ?? [])
        .filter((p) => p.seller_id && p.seller_id !== mySellerId)
        .map((p) => [p.seller_id!, { sellerId: p.seller_id!, sampleProduct: p }])
    ).values()
  )

  const content = (
    <div className="space-y-6 animate-fade-in">
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-line pb-5">
        <div>
          <p className="text-[11px] font-medium tracking-[0.18em] text-ink-subtle uppercase">
            Mensajería directa
          </p>
          <h1 className="mt-1 font-editorial text-3xl font-normal text-ink">Conversaciones</h1>
        </div>
        {!embedded && (
          <Button type="button" variant="primary" size="sm" onClick={() => setNewChatOpen(true)}>
            <Plus className="h-4 w-4" />
            Nueva conversación
          </Button>
        )}
      </div>

      {conversationsQuery.isLoading ? (
        <div className="grid gap-4 lg:grid-cols-12">
          <div className="skeleton-shimmer h-[480px] rounded-[6px] lg:col-span-4" />
          <div className="skeleton-shimmer h-[480px] rounded-[6px] lg:col-span-8" />
        </div>
      ) : conversationsQuery.isError ? (
        <ErrorState
          title="No pudimos cargar tus conversaciones"
          message={
            conversationsQuery.error instanceof ApiError
              ? conversationsQuery.error.message
              : 'Intenta nuevamente.'
          }
          onRetry={() => void conversationsQuery.refetch()}
        />
      ) : conversations.length === 0 ? (
        <EmptyState
          icon={<MessageSquare className="h-5 w-5" strokeWidth={1.6} />}
          title="Aún no tienes conversaciones"
          description="Cuando consultes a un vendedor desde un producto o recibas preguntas de compradores, aparecerán aquí."
          action={
            !embedded ? (
              <div className="flex flex-wrap justify-center gap-2.5">
                <Button variant="primary" onClick={() => setNewChatOpen(true)}>
                  <Plus className="h-4 w-4" />
                  Iniciar conversación
                </Button>
                <Link to="/catalog">
                  <Button variant="outline">Explorar catálogo</Button>
                </Link>
              </div>
            ) : undefined
          }
        />
      ) : (
        <div className="grid h-[calc(100vh-230px)] min-h-[420px] max-h-[540px] overflow-hidden rounded-[6px] border border-line bg-surface lg:grid-cols-12">
          {/* Left: Conversation List */}
          <aside className="flex min-h-0 flex-col border-b border-line bg-canvas/50 lg:col-span-4 lg:border-b-0 lg:border-r">
            <div className="shrink-0 border-b border-line px-4 py-3 text-[11px] font-semibold uppercase tracking-wider text-ink-subtle">
              Bandeja ({conversations.length})
            </div>
            <div className="min-h-0 flex-1 divide-y divide-line overflow-y-auto">
              {conversations.map((conv) => {
                const counterpart = getCounterpartLabel(conv, mySellerId)
                const selected = conv.conversation_id === activeConvId
                return (
                  <button
                    key={conv.conversation_id}
                    type="button"
                    onClick={() => setSearchParams({ c: conv.conversation_id })}
                    className={`flex w-full items-start justify-between gap-3 px-4 py-3.5 text-left transition-colors ${
                      selected ? 'bg-surface border-l-2 border-l-ink' : 'hover:bg-stone/50'
                    }`}
                  >
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2">
                        <span className="truncate text-sm font-medium text-ink">
                          {counterpart.name}
                        </span>
                        <span className="shrink-0 rounded-[2px] border border-line bg-canvas px-1.5 py-0.5 text-[10px] text-ink-subtle">
                          {counterpart.role}
                        </span>
                      </div>
                      <p className="mt-1 truncate text-xs text-ink-muted">
                        {conv.last_message ?? 'Conversación iniciada'}
                      </p>
                    </div>
                    {conv.unread_count > 0 && (
                      <span className="flex h-5 min-w-5 shrink-0 items-center justify-center rounded-full bg-terracotta px-1.5 font-mono text-[10px] font-medium text-surface">
                        {conv.unread_count}
                      </span>
                    )}
                  </button>
                )
              })}
            </div>
          </aside>

          {/* Right: Active Thread */}
          <section className="flex min-h-0 flex-col overflow-hidden lg:col-span-8">
            {activeConversation ? (
              <>
                {/* Thread Header */}
                <div className="flex shrink-0 items-center justify-between gap-3 border-b border-line px-5 py-3">
                  <div className="flex items-center gap-2.5">
                    {getCounterpartLabel(activeConversation, mySellerId).role === 'Vendedor' ? (
                      <Store className="h-4 w-4 text-ink-muted" strokeWidth={1.6} />
                    ) : (
                      <User className="h-4 w-4 text-ink-muted" strokeWidth={1.6} />
                    )}
                    <div>
                      <p className="text-sm font-semibold text-ink">
                        {getCounterpartLabel(activeConversation, mySellerId).name}
                      </p>
                      <p className="text-[11px] text-ink-subtle">
                        {activeConversation.order_id
                          ? `Orden #${activeConversation.order_id}`
                          : activeConversation.product_public_id
                            ? 'Consulta sobre producto'
                            : 'Conversación directa'}
                      </p>
                    </div>
                  </div>
                  {activeConversation.product_public_id && (
                    <Link
                      to={`/products/${activeConversation.product_public_id}`}
                      className="text-xs font-medium text-ink-muted hover:text-terracotta"
                    >
                      Ver producto →
                    </Link>
                  )}
                </div>

                {/* Messages Stream (internal scroll only) */}
                <div
                  ref={messagesContainerRef}
                  className="min-h-0 flex-1 space-y-3 overflow-y-auto bg-canvas/40 px-5 py-4"
                >
                  {messagesQuery.isLoading ? (
                    <div className="space-y-3">
                      <div className="skeleton-shimmer h-12 w-2/3 rounded" />
                      <div className="skeleton-shimmer ml-auto h-12 w-1/2 rounded" />
                    </div>
                  ) : messagesQuery.isError ? (
                    <ErrorState
                      message={
                        messagesQuery.error instanceof ApiError
                          ? messagesQuery.error.message
                          : 'No pudimos cargar los mensajes.'
                      }
                      onRetry={() => void messagesQuery.refetch()}
                    />
                  ) : messages.length === 0 ? (
                    <p className="py-10 text-center text-xs text-ink-subtle">
                      Aún no hay mensajes. Escribe el primero abajo.
                    </p>
                  ) : (
                    messages.map((msg) => {
                      const isSellerConv =
                        mySellerId !== undefined && activeConversation.seller_id === mySellerId
                      const isMine = isSellerConv
                        ? msg.sender_user_id === activeConversation.seller_user_id
                        : msg.sender_user_id === activeConversation.buyer_user_id

                      return (
                        <div
                          key={msg.id}
                          className={`flex flex-col ${isMine ? 'items-end' : 'items-start'}`}
                        >
                          <div
                            className={`max-w-[78%] rounded-[6px] px-3.5 py-2.5 text-sm leading-relaxed ${
                              isMine
                                ? 'bg-ink text-surface'
                                : 'border border-line bg-surface text-ink'
                            }`}
                          >
                            {!isMine && (msg.sender_name || msg.sender_first_name) && (
                              <p className="mb-0.5 text-[11px] font-semibold text-ink-muted">
                                {msg.sender_name ?? msg.sender_first_name}
                              </p>
                            )}
                            <p className="whitespace-pre-wrap break-words">{msg.body}</p>
                          </div>
                          <span className="mt-1 text-[10px] text-ink-subtle">
                            {formatDateTime(msg.created_at)}
                          </span>
                        </div>
                      )
                    })
                  )}
                </div>

                {/* Message Composer */}
                <form
                  onSubmit={handleSend}
                  className="flex shrink-0 items-center gap-2 border-t border-line bg-surface px-4 py-3"
                >
                  <input
                    type="text"
                    maxLength={2000}
                    value={draft}
                    onChange={(e) => setDraft(e.target.value)}
                    placeholder="Escribe un mensaje..."
                    className="h-10 flex-1 rounded-[4px] border border-line bg-canvas px-3.5 text-sm text-ink placeholder:text-ink-subtle focus:border-ink focus:outline-none"
                    disabled={sendMutation.isPending}
                  />
                  <Button
                    type="submit"
                    variant="primary"
                    loading={sendMutation.isPending}
                    disabled={!draft.trim()}
                  >
                    <Send className="h-4 w-4" strokeWidth={1.7} />
                    <span className="hidden sm:inline">Enviar</span>
                  </Button>
                </form>
              </>
            ) : (
              <div className="flex flex-1 items-center justify-center p-8 text-xs text-ink-subtle">
                Selecciona una conversación para leer los mensajes.
              </div>
            )}
          </section>
        </div>
      )}

      <Modal
        open={newChatOpen}
        onClose={() => setNewChatOpen(false)}
        title="Nueva conversación"
        description="Elige una tienda del catálogo o ingresa su número de tienda para escribirle."
        maxWidth="max-w-md"
      >
        <div className="space-y-5">
          {availableSellers.length > 0 && (
            <div className="space-y-2">
              <p className="text-xs font-medium uppercase tracking-wider text-ink-subtle">
                Tiendas en el catálogo
              </p>
              <div className="max-h-56 divide-y divide-line overflow-y-auto rounded-[4px] border border-line">
                {availableSellers.map(({ sellerId, sampleProduct }) => (
                  <button
                    key={sellerId}
                    type="button"
                    disabled={createConvMutation.isPending}
                    onClick={() =>
                      createConvMutation.mutate({
                        seller_id: sellerId,
                        product_public_id: sampleProduct.public_id,
                      })
                    }
                    className="flex w-full items-center justify-between gap-3 px-3.5 py-3 text-left text-xs transition-colors hover:bg-canvas"
                  >
                    <div className="min-w-0">
                      <p className="font-medium text-ink">Tienda #{sellerId}</p>
                      <p className="truncate text-ink-muted">{sampleProduct.name}</p>
                    </div>
                    <span className="shrink-0 font-medium text-terracotta">Escribir →</span>
                  </button>
                ))}
              </div>
            </div>
          )}

          <form
            onSubmit={(e) => {
              e.preventDefault()
              const id = Number(manualSellerId)
              if (!Number.isInteger(id) || id <= 0) {
                toast.error('ID inválido', 'Ingresa un número de tienda válido.')
                return
              }
              createConvMutation.mutate({ seller_id: id })
            }}
            className="space-y-3 border-t border-line pt-4"
          >
            <FormField label="O ingresa el número de tienda" htmlFor="chat_seller_id">
              <div className="flex gap-2">
                <Input
                  id="chat_seller_id"
                  type="number"
                  min={1}
                  placeholder="Ej. 1"
                  value={manualSellerId}
                  onChange={(e) => setManualSellerId(e.target.value)}
                  className="font-mono"
                />
                <Button type="submit" loading={createConvMutation.isPending}>
                  Iniciar
                </Button>
              </div>
            </FormField>
          </form>
        </div>
      </Modal>
    </div>
  )

  if (embedded) return content
  return <div className="mx-auto max-w-[1160px] px-4 py-10 sm:px-6 lg:px-10">{content}</div>
}
