# Панель обращений

Веб-интерфейс сотрудников для бэкенда [system-ai-backend](https://github.com/IT-Run-Studio-LLC/system-ai-backend):
очередь обращений, карточка с перепиской, назначение, смена статусов, результат,
уведомления, справочники, сотрудники, журнал действий и статистика.
Дизайн перенесён с панели ManasCRM (те же цвета, шрифт Inter, иконки и раскладка).

## Стек

- React 19, TypeScript, Vite, react-router
- openapi-fetch и типы из OpenAPI-схемы бэкенда: путь, метод или поле запроса,
  которого нет в схеме, не пройдёт проверку типов
- Vitest и Testing Library для модульных тестов, Playwright для сквозных
- oxlint

## Запуск

Нужны Node.js 22+ и запущенный бэкенд (по умолчанию `http://127.0.0.1:8000`).

```sh
npm install
cp .env.example .env     # при необходимости поменять VITE_API_TARGET
npm run dev
```

Бэкенд не отдаёт заголовки CORS, поэтому все запросы идут на тот же адрес, что и
страница: в разработке `/api` проксирует Vite (`vite.config.ts`), в продакшене
фронтенд и бэкенд нужно отдавать с одного домена (например, nginx раздаёт `dist/`
и проксирует `/api/` на Django).

Вход по рабочей почте и паролю через `POST /api/v1/accounts/auth/login/` (JWT).
Токен обновляется автоматически через `/auth/refresh/`, при неудаче сессия
завершается.

## Команды

| Команда | Что делает |
| --- | --- |
| `npm run dev` | сервер разработки |
| `npm run build` | проверка типов и сборка в `dist/` |
| `npm run typecheck` | только проверка типов |
| `npm run lint` | oxlint |
| `npm run test` | модульные тесты |
| `npm run e2e` | сквозные тесты против живого бэкенда |
| `npm run check` | типы, линтер, тесты и сборка разом |
| `npm run api:schema` | скачать свежую схему с бэкенда в `openapi/schema.json` |
| `npm run api:types` | пересобрать `src/api/schema.d.ts` из схемы |

После изменений в API бэкенда: `npm run api:schema`, `npm run api:types`,
`npm run check`. Тест `src/test/contract.test.ts` дополнительно сверяет все
вызовы `api.GET/POST/PATCH/DELETE` в коде, подписи статусов и таблицу переходов
с текущей схемой.

## Сквозные тесты

Сценарии меняют данные, поэтому их запускают на свежей базе с демо-данными:

```sh
# в каталоге бэкенда
rm -f db.sqlite3
python manage.py migrate
python manage.py seed_demo
python manage.py createsuperuser   # для сценариев администратора
python manage.py runserver 8000

# в каталоге фронтенда
E2E_ADMIN_EMAIL=... E2E_ADMIN_PASSWORD=... npm run e2e
```

По умолчанию используется установленный Google Chrome (`E2E_CHANNEL=chrome`);
можно указать `E2E_CHANNEL=chromium` после `npx playwright install chromium`.
Без `E2E_ADMIN_EMAIL` сценарии администратора пропускаются. Каждый тест падает,
если в консоли браузера была ошибка или API ответил неожиданным 4xx/5xx.

Что проверяется: вход и выход, видимость очереди по подразделению, ответ жителю
(в демо без токена бота: ошибка доставки показывается, сообщение остаётся в
переписке), смена категории, внутренний комментарий, назначение, уведомление
исполнителю, смена статусов, фиксация результата, запрет закрытия без
доставленного ответа, повторное открытие по запросу жителя, справочники,
учётные записи, журнал, статистика, каналы и разбор ИИ.

## Экраны и API

| Экран | Эндпоинты |
| --- | --- |
| Вход | `accounts/auth/login/`, `auth/refresh/`, `accounts/users/me/`, `staff/?search=` (роли) |
| Обращения | `appeals/` с фильтрами `search`, `status`, `category`, `organization`, `source_channel`, `priority`, `is_emergency`, `created_after`; `categories/`, `organizations/` |
| Карточка | `appeals/{id}/`, `timeline/`, `feedback/`, `attachments/`, `comments/`, `transition/`, `category/`, `assign/`, `complete/`, `messages/outbound/`, `integrations/telegram|whatsapp/appeals/{id}/reply/`, `reopen-requests/{id}/review/`, `departments/`, `staff/` |
| Уведомления | `notifications/`, `notifications/{id}/read/` |
| Статистика | `appeals/` (поле `count` по статусам, каналам, приоритетам и категориям) |
| Каналы связи | `integrations/telegram/health/`, `integrations/whatsapp/health/` |
| Разбор ИИ | `ai/jobs/`, `ai/results/` |
| Справочники | `categories/`, `organizations/`, `departments/`, `urgency-levels/` |
| Сотрудники | `accounts/users/`, `staff/` |
| Журнал | `audit/events/` |

Кнопки показываются по ролям так же, как их проверяет бэкенд
(`src/lib/permissions.ts`, `src/lib/workflow.ts`); окончательное решение всё равно
за бэкендом.

## Чего не хватает в API

Экраны старой панели, для которых в бэкенде пока нет данных, не сделаны:

- карта и адреса: в обращении нет координат и адреса (модели `geo` без API);
- сроки и просрочка: нет дедлайна SLA и признака просрочки (модели `sla` без API),
  поэтому плитка «Просроченные» заменена на «Экстренные»;
- профиль жителя: в обращении только `citizen` (id), отдельного эндпоинта нет;
- в списке обращений нет текста и миниатюры фото;
- в `accounts/users/me/` нет ролей: они берутся из `staff/?search=`, а исполнителю
  этот список закрыт (403), поэтому его роль определяется по этому ответу;
- назначение ролей и подразделений сотрудникам: в API есть только справочник ролей `accounts/roles/`, привязать роль к сотруднику нельзя;
- создать обращение вручную нельзя (только `appeals/from-message/` по id сообщения);
- выгрузки в Excel нет;
- у вложений нет ссылки на скачивание файла;
- настройки бота, быстрые ответы и рассылки отсутствуют.

## Найденные расхождения в бэкенде

- `GET appeals/{id}/feedback/` по схеме возвращает `AppealRating`, а на деле
  `{rating, reopen_requests, feedback_token}`. Фронтенд понимает оба варианта
  (`parseFeedback` в `src/pages/appeal/actions.ts`).
- `seed_demo` создаёт JA-2026-000002 в статусе «В работе» без `started_at`.
  Для такого обращения `POST appeals/{id}/complete/` падает с 500:
  `InvalidStatusTransition` не перехватывается во view. Фронтенд показывает
  «Ошибка на сервере», сквозной тест проходит через новый цикл работы.
- Номер запроса на повторное открытие есть только в `feedback/`, в хронологии
  его нет.
