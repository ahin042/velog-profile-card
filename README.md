# 벨로그 프로필 🌱

> 벨로그 프로필을 GitHub README에 카드 이미지로 보여줍니다. 포크나 설치 없이 한 줄만 붙이면 됩니다.

![그라데이션 테마 카드 미리보기](docs/gradient.svg)

## 사용법

아래 한 줄을 README에 붙여 넣고, `벨로그아이디` 두 곳을 본인 아이디로 바꾸세요.

```md
[![벨로그 카드](https://velog-profile-card.vercel.app/api/card?name=벨로그아이디&theme=gradient)](https://velog.io/@벨로그아이디)
```

## 옵션

주소 뒤에 `&이름=값`으로 붙입니다.

| 이름 | 설명 | 값 | 기본값 |
|---|---|---|---|
| `name` | 벨로그 아이디 (필수). 앞에 `@`가 있어도 됩니다. | 예: `velog` | 없음 |
| `theme` | 카드 테마 | `white`, `black`, `gradient` | `white` |
| `tags` | 보여줄 태그 수 | `1`~`5` | `5` |

- 태그는 글이 많은 순서로, 글 수가 같으면 이름순으로 보여줍니다.
- 한 줄에 들어가지 않는 태그는 `+8`처럼 남은 개수로 표시합니다.
- 태그가 없으면 태그 상자를 숨기고 카드 높이를 줄입니다.

### 테마

| 이름 | 미리보기 |
|---|---|
| `white` | ![화이트 테마](docs/white.svg) |
| `black` | ![블랙 테마](docs/black.svg) |
| `gradient` | ![그라데이션 테마](docs/gradient.svg) |

## 알아두기

- 카드는 4시간 동안 캐시됩니다. 프로필을 바꿔도 바로 반영되지 않을 수 있습니다.
- 프로필 사진이 2MB보다 크거나 제때 받지 못하면 기본 사람 그림이 나옵니다.
- 벨로그에 연결하지 못하면 최근 카드를 보여주고, 최근 카드가 없으면 안내 카드를 보여줍니다.
- 글꼴은 보는 사람의 기기에 있는 것을 쓰므로 기기마다 조금 다르게 보일 수 있습니다.

## 직접 배포하기

[Vercel](https://vercel.com) 계정만 있으면 됩니다. 환경 변수나 데이터베이스는 필요 없습니다.

1. 이 저장소를 포크합니다.
2. Vercel에서 **Add New → Project**를 누르고 포크한 저장소를 가져옵니다.
3. 설정을 바꾸지 말고 **Deploy**를 누릅니다.
4. `https://내배포주소/api/card?name=velog`를 열어 카드가 나오는지 확인합니다.

함수는 서울 지역(`icn1`)에서 실행됩니다. 바꾸려면 `vercel.json`의 `regions`를 고치세요.

## 기여하기

버그 제보와 제안은 [이슈](https://github.com/ahin042/velog-profile-card/issues)로 남겨 주세요. 코드를 고치려면 Node.js 22 이상이 필요합니다.

```bash
git clone https://github.com/ahin042/velog-profile-card.git
cd velog-profile-card
npm install
npm run dev
```

`http://localhost:3000/api/card?name=velog`에서 카드를 확인할 수 있습니다. PR을 보내기 전에 아래 두 명령이 통과하는지 확인해 주세요.

```bash
npm run typecheck
npm test
```

| 파일 | 하는 일 |
|---|---|
| `api/card.ts` | 요청을 받아 카드를 돌려줍니다. 옵션과 캐시를 다룹니다. |
| `src/velog.ts` | 벨로그에서 프로필과 사진을 조회합니다. 벨로그와 통신하는 코드는 여기에만 둡니다. |
| `src/card.ts` | 카드를 SVG로 그립니다. |
| `src/themes.ts` | 테마 색입니다. 새 테마는 여기에 추가합니다. |
| `src/text.ts` | 특수문자를 변환하고 긴 글자를 자릅니다. |
| `src/backup.ts` | 벨로그 장애 때 쓸 최근 프로필을 보관합니다. |

## 안내

이 프로젝트는 **벨로그 공식 서비스가 아니며**, 벨로그와 관련이 없습니다. 벨로그의 공개 API를 사용하므로 벨로그가 바뀌면 동작하지 않을 수 있습니다.

벨로그 이름과 로고의 권리는 벨로그에 있으며, 카드의 출처를 나타내는 용도로만 사용합니다.

## 라이선스

[MIT](LICENSE). 벨로그 로고는 여기에 포함되지 않습니다.
