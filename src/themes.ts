// 색은 피그마 "수정본" 3개의 값을 그대로 옮긴 것입니다.
// 카드 바깥 테두리(border)만 피그마의 #999999보다 눈에 덜 띄는 색으로 바꿨습니다.

export interface RadialGradient {
  // 피그마가 내보낸 값으로, 560x194 카드와 반지름 10인 원을 기준으로 합니다.
  transform: string;
  stops: { offset: number; color: string }[];
}

export interface Theme {
  background: string | RadialGradient;
  border: string;
  // 이름, 숫자, 태그
  text: string;
  // 아이디, 소개, 이름표, 나머지 태그 수
  subText: string;
  tagBorder: string;
  avatarBackground: string;
  avatarPerson: string;
}

const white: Theme = {
  background: '#ffffff',
  border: '#d9d9d9',
  text: '#000000',
  subText: '#595959',
  tagBorder: '#cccccc',
  avatarBackground: '#e6e6e6',
  avatarPerson: '#8c8c8c',
};

const black: Theme = {
  background: '#000000',
  border: '#333333',
  text: '#ffffff',
  subText: '#b3b3b3',
  tagBorder: '#666666',
  avatarBackground: '#333333',
  avatarPerson: '#a6a6a6',
};

const gradient: Theme = {
  ...white,
  background: {
    transform: 'matrix(-38.518 2.3468 -1.4979 -28.002 560 188.52)',
    stops: [
      { offset: 0, color: '#6dedc7' },
      { offset: 0.25, color: '#92f2d5' },
      { offset: 0.5, color: '#b6f6e3' },
      { offset: 1, color: '#ffffff' },
    ],
  },
  subText: '#454545',
  tagBorder: 'rgba(0, 0, 0, 0.22)',
};

const themes = new Map<string, Theme>(Object.entries({ white, black, gradient }));

// 테마 이름이 없거나 모르는 이름이면 기본 테마(white)를 돌려줍니다.
export function getTheme(name?: string | null): Theme {
  return themes.get(name ?? '') ?? white;
}
