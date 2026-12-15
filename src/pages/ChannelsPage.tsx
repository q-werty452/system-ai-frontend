import { api } from '../api/client'
import { unwrap } from '../api/errors'
import { ErrorNote, Loading, PageHead } from '../components/ui'
import { useLoad } from '../hooks/useLoad'

// Настроек бота, ключей и рассылок в system-ai-backend нет. Здесь только
// проверка конфигурации каналов, которую бэкенд отдаёт администратору.

function Check({ name, ok }: { name: string; ok: boolean }) {
  return (
    <div className="kv">
      <span>{name}</span>
      <b className="row" style={{ gap: 6 }}>
        <i className={`status-dot ${ok ? 'ok' : 'bad'}`} />
        {ok ? 'настроено' : 'не настроено'}
      </b>
    </div>
  )
}

export function ChannelsPage() {
  const health = useLoad(async () => {
    const [telegram, whatsapp] = await Promise.all([
      api.GET('/api/v1/integrations/telegram/health/'),
      api.GET('/api/v1/integrations/whatsapp/health/'),
    ])
    return { telegram: unwrap(telegram), whatsapp: unwrap(whatsapp) }
  }, [])

  return (
    <>
      <PageHead title="Каналы связи">
        <button className="btn ghost" onClick={health.reload}>Проверить ещё раз</button>
      </PageHead>
      {health.error && <ErrorNote text={health.error} />}
      {health.loading && !health.data ? (
        <Loading />
      ) : health.data ? (
        <div className="grid-2">
          <div className="card">
            <h2>Telegram</h2>
            <Check name="Канал работает" ok={health.data.telegram.ok} />
            <Check name="Конфигурация" ok={health.data.telegram.configured} />
            <Check name="Токен бота" ok={health.data.telegram.bot_token_configured} />
            <Check name="Webhook" ok={health.data.telegram.webhook_configured} />
          </div>
          <div className="card">
            <h2>WhatsApp</h2>
            <Check name="Конфигурация" ok={health.data.whatsapp.configured} />
            <Check name="Webhook" ok={health.data.whatsapp.webhook_configured} />
            <Check name="Токен подтверждения" ok={health.data.whatsapp.verify_token_configured} />
            <Check name="Секрет приложения" ok={health.data.whatsapp.app_secret_configured} />
            <Check name="Ключ доступа" ok={health.data.whatsapp.access_token_configured} />
            <Check name="Номер телефона" ok={health.data.whatsapp.phone_number_id_configured} />
            <Check name="Бизнес-аккаунт" ok={health.data.whatsapp.business_account_id_configured} />
            <Check name="Версия Graph API" ok={health.data.whatsapp.graph_api_version_configured} />
            <Check name="Тайм-аут" ok={health.data.whatsapp.timeout_configured} />
          </div>
        </div>
      ) : null}
    </>
  )
}
