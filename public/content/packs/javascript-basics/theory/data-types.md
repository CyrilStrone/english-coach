## Восемь типов

| Тип | Пример |
| --- | --- |
| `number` | `42`, `3.14`, `-Infinity`, `NaN` |
| `bigint` | `10n` |
| `string` | `'текст'`, `"текст"`, `` `текст` `` |
| `boolean` | `true`, `false` |
| `null` | `null` |
| `undefined` | `undefined` |
| `object` | `{ name: 'Анна' }`, массивы, функции |
| `symbol` | `Symbol('id')` |

Отдельных типов для целых и дробных чисел нет — все они `number`. Специальные значения `Infinity` и `NaN` тоже относятся к `number`.

## typeof

Оператор `typeof` возвращает тип значения строкой:

```js
typeof 10; // 'number'
typeof 'text'; // 'string'
typeof undefined; // 'undefined'
```

Два исключения: `typeof null` возвращает `'object'`, а `typeof function () {}` — `'function'`.
