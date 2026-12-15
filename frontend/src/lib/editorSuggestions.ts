import type { Monaco } from '@monaco-editor/react';
import type { editor, languages, Position } from 'monaco-editor';
import type { CodeLanguage } from '@/lib/problemsApi';

export interface CodeShortcut {
  prefix: string;
  description: string;
  preview: string;
  body: string;
}

type SuggestionKind = 'keyword' | 'function' | 'method' | 'class' | 'constant';

interface CodeSuggestion {
  label: string;
  insertText: string;
  description: string;
  kind: SuggestionKind;
}

export const JAVA_SHORTCUTS: CodeShortcut[] = [
  {
    prefix: 'main',
    description: 'Hàm main',
    preview: 'public static void main(String[] args) { }',
    body: 'public static void main(String[] args) {\n\t$0\n}',
  },
  {
    prefix: 'sout',
    description: 'In ra màn hình',
    preview: 'System.out.println();',
    body: 'System.out.println($1);',
  },
  {
    prefix: 'sc',
    description: 'Tạo Scanner để đọc dữ liệu',
    preview: 'Scanner sc = new Scanner(System.in);',
    body: 'Scanner ${1:sc} = new Scanner(System.in);',
  },
  {
    prefix: 'inpl',
    description: 'Đọc n rồi đọc mảng n số nguyên',
    preview: 'int n = sc.nextInt(); int[] a = new int[n]; ...',
    body: 'int ${1:n} = sc.nextInt();\nint[] ${2:a} = new int[$1];\nfor (int i = 0; i < $1; i++) {\n\t$2[i] = sc.nextInt();\n}',
  },
  {
    prefix: 'fori',
    description: 'Vòng lặp for theo chỉ số',
    preview: 'for (int i = 0; i < n; i++) { }',
    body: 'for (int ${1:i} = 0; $1 < ${2:n}; $1++) {\n\t$0\n}',
  },
  {
    prefix: 'fore',
    description: 'Duyệt từng phần tử của mảng',
    preview: 'for (int x : a) { }',
    body: 'for (${1:int} ${2:x} : ${3:a}) {\n\t$0\n}',
  },
  {
    prefix: 'while',
    description: 'Vòng lặp while',
    preview: 'while (condition) { }',
    body: 'while (${1:condition}) {\n\t$0\n}',
  },
  {
    prefix: 'if',
    description: 'Câu lệnh if',
    preview: 'if (condition) { }',
    body: 'if (${1:condition}) {\n\t$0\n}',
  },
  {
    prefix: 'ifelse',
    description: 'Câu lệnh if else',
    preview: 'if (condition) { } else { }',
    body: 'if (${1:condition}) {\n\t$2\n} else {\n\t$0\n}',
  },
  {
    prefix: 'arr',
    description: 'Tạo mảng số nguyên',
    preview: 'int[] a = new int[n];',
    body: 'int[] ${1:a} = new int[${2:n}];',
  },
  {
    prefix: 'list',
    description: 'Tạo danh sách ArrayList',
    preview: 'List<Integer> list = new ArrayList<>();',
    body: 'List<${1:Integer}> ${2:list} = new ArrayList<>();',
  },
  {
    prefix: 'map',
    description: 'Tạo HashMap',
    preview: 'Map<Integer, Integer> map = new HashMap<>();',
    body: 'Map<${1:Integer}, ${2:Integer}> ${3:map} = new HashMap<>();',
  },
  {
    prefix: 'readall',
    description: 'Đọc dữ liệu nhanh bằng BufferedReader (cần import java.io.*)',
    preview: 'BufferedReader reader = ...; StringTokenizer tokenizer = ...;',
    body: 'BufferedReader ${1:reader} = new BufferedReader(new InputStreamReader(System.in));\nStringTokenizer ${2:tokenizer} = new StringTokenizer($1.readLine());',
  },
];

export const PYTHON_SHORTCUTS: CodeShortcut[] = [
  {
    prefix: 'main',
    description: 'Hàm main và lời gọi chạy',
    preview: 'def main(): ... if __name__ == "__main__": main()',
    body: 'def main():\n\t$0\n\n\nif __name__ == "__main__":\n\tmain()',
  },
  {
    prefix: 'pr',
    description: 'In ra màn hình',
    preview: 'print()',
    body: 'print($1)',
  },
  {
    prefix: 'inp',
    description: 'Đọc một số nguyên',
    preview: 'n = int(input())',
    body: '${1:n} = int(input())',
  },
  {
    prefix: 'inpl',
    description: 'Đọc một dòng nhiều số nguyên thành list',
    preview: 'a = list(map(int, input().split()))',
    body: '${1:a} = list(map(int, input().split()))',
  },
  {
    prefix: 'fori',
    description: 'Vòng lặp for theo chỉ số',
    preview: 'for i in range(n):',
    body: 'for ${1:i} in range(${2:n}):\n\t$0',
  },
  {
    prefix: 'fore',
    description: 'Duyệt từng phần tử của list',
    preview: 'for x in a:',
    body: 'for ${1:x} in ${2:a}:\n\t$0',
  },
  {
    prefix: 'while',
    description: 'Vòng lặp while',
    preview: 'while condition:',
    body: 'while ${1:condition}:\n\t$0',
  },
  {
    prefix: 'if',
    description: 'Câu lệnh if',
    preview: 'if condition:',
    body: 'if ${1:condition}:\n\t$0',
  },
  {
    prefix: 'ifelse',
    description: 'Câu lệnh if else',
    preview: 'if condition: ... else: ...',
    body: 'if ${1:condition}:\n\t$2\nelse:\n\t$0',
  },
  {
    prefix: 'arr',
    description: 'Tạo list n phần tử bằng 0',
    preview: 'a = [0] * n',
    body: '${1:a} = [0] * ${2:n}',
  },
  {
    prefix: 'dict',
    description: 'Tạo dict rỗng',
    preview: 'd = {}',
    body: '${1:d} = {}',
  },
  {
    prefix: 'def',
    description: 'Khung hàm',
    preview: 'def name(params):',
    body: 'def ${1:name}(${2:params}):\n\t$0',
  },
  {
    prefix: 'readall',
    description: 'Đọc toàn bộ dữ liệu vào một lần',
    preview: 'import sys / data = sys.stdin.read().split()',
    body: 'import sys\n${1:data} = sys.stdin.read().split()',
  },
];

const JAVA_KEYWORDS = [
  'abstract', 'boolean', 'break', 'byte', 'case', 'catch', 'char', 'class', 'continue', 'default',
  'do', 'double', 'else', 'extends', 'false', 'final', 'finally', 'float', 'for', 'if', 'implements',
  'import', 'instanceof', 'int', 'interface', 'long', 'new', 'null', 'private', 'protected', 'public',
  'return', 'short', 'static', 'super', 'switch', 'this', 'throw', 'throws', 'true', 'try', 'var',
  'void', 'while',
];

const PYTHON_KEYWORDS = [
  'and', 'as', 'break', 'class', 'continue', 'def', 'del', 'elif', 'else', 'except', 'False',
  'finally', 'for', 'from', 'global', 'if', 'import', 'in', 'is', 'lambda', 'None', 'nonlocal',
  'not', 'or', 'pass', 'return', 'True', 'try', 'while', 'with', 'yield',
];

const JAVA_GLOBAL_SUGGESTIONS: CodeSuggestion[] = [
  { label: 'Math', insertText: 'Math', description: 'Các hàm toán học', kind: 'class' },
  { label: 'Arrays', insertText: 'Arrays', description: 'Các hàm xử lý mảng', kind: 'class' },
  { label: 'Collections', insertText: 'Collections', description: 'Các hàm xử lý danh sách', kind: 'class' },
  { label: 'Integer', insertText: 'Integer', description: 'Kiểu số nguyên dạng đối tượng', kind: 'class' },
  { label: 'Long', insertText: 'Long', description: 'Kiểu số nguyên lớn dạng đối tượng', kind: 'class' },
  { label: 'String', insertText: 'String', description: 'Kiểu chuỗi', kind: 'class' },
  { label: 'StringBuilder', insertText: 'StringBuilder', description: 'Ghép chuỗi nhanh', kind: 'class' },
  { label: 'Scanner', insertText: 'Scanner', description: 'Đọc dữ liệu từ bàn phím', kind: 'class' },
  { label: 'ArrayList', insertText: 'ArrayList', description: 'Danh sách co giãn', kind: 'class' },
  { label: 'HashMap', insertText: 'HashMap', description: 'Bảng ánh xạ khóa và giá trị', kind: 'class' },
  { label: 'HashSet', insertText: 'HashSet', description: 'Tập hợp không trùng phần tử', kind: 'class' },
  { label: 'System.out.println', insertText: 'System.out.println($1)', description: 'In ra màn hình rồi xuống dòng', kind: 'function' },
  { label: 'System.out.print', insertText: 'System.out.print($1)', description: 'In ra màn hình, không xuống dòng', kind: 'function' },
];

const JAVA_MEMBER_SUGGESTIONS: Record<string, CodeSuggestion[]> = {
  Math: [
    { label: 'max', insertText: 'max(${1:a}, ${2:b})', description: 'Số lớn hơn trong hai số', kind: 'method' },
    { label: 'min', insertText: 'min(${1:a}, ${2:b})', description: 'Số nhỏ hơn trong hai số', kind: 'method' },
    { label: 'abs', insertText: 'abs(${1:x})', description: 'Giá trị tuyệt đối', kind: 'method' },
    { label: 'sqrt', insertText: 'sqrt(${1:x})', description: 'Căn bậc hai', kind: 'method' },
    { label: 'pow', insertText: 'pow(${1:a}, ${2:b})', description: 'Lũy thừa a mũ b', kind: 'method' },
  ],
  Arrays: [
    { label: 'sort', insertText: 'sort(${1:a})', description: 'Sắp xếp mảng tăng dần', kind: 'method' },
    { label: 'fill', insertText: 'fill(${1:a}, ${2:value})', description: 'Gán cùng một giá trị cho cả mảng', kind: 'method' },
    { label: 'toString', insertText: 'toString(${1:a})', description: 'Chuyển mảng thành chuỗi để in', kind: 'method' },
  ],
  Collections: [
    { label: 'sort', insertText: 'sort(${1:list})', description: 'Sắp xếp danh sách tăng dần', kind: 'method' },
    { label: 'reverse', insertText: 'reverse(${1:list})', description: 'Đảo ngược danh sách', kind: 'method' },
    { label: 'max', insertText: 'max(${1:list})', description: 'Phần tử lớn nhất', kind: 'method' },
    { label: 'min', insertText: 'min(${1:list})', description: 'Phần tử nhỏ nhất', kind: 'method' },
  ],
  Integer: [
    { label: 'parseInt', insertText: 'parseInt(${1:s})', description: 'Chuyển chuỗi thành số nguyên', kind: 'method' },
    { label: 'MAX_VALUE', insertText: 'MAX_VALUE', description: 'Số nguyên lớn nhất', kind: 'constant' },
    { label: 'MIN_VALUE', insertText: 'MIN_VALUE', description: 'Số nguyên nhỏ nhất', kind: 'constant' },
  ],
  Long: [
    { label: 'parseLong', insertText: 'parseLong(${1:s})', description: 'Chuyển chuỗi thành số nguyên lớn', kind: 'method' },
    { label: 'MAX_VALUE', insertText: 'MAX_VALUE', description: 'Số long lớn nhất', kind: 'constant' },
  ],
  String: [
    { label: 'valueOf', insertText: 'valueOf(${1:x})', description: 'Chuyển giá trị thành chuỗi', kind: 'method' },
    { label: 'join', insertText: 'join(${1:" "}, ${2:list})', description: 'Ghép các phần tử bằng dấu phân cách', kind: 'method' },
  ],
};

const JAVA_OBJECT_MEMBER_SUGGESTIONS: CodeSuggestion[] = [
  { label: 'nextInt', insertText: 'nextInt()', description: 'Scanner: đọc một số nguyên', kind: 'method' },
  { label: 'nextLong', insertText: 'nextLong()', description: 'Scanner: đọc một số nguyên lớn', kind: 'method' },
  { label: 'nextLine', insertText: 'nextLine()', description: 'Scanner: đọc cả một dòng', kind: 'method' },
  { label: 'next', insertText: 'next()', description: 'Scanner: đọc một từ', kind: 'method' },
  { label: 'length', insertText: 'length()', description: 'Chuỗi: độ dài chuỗi', kind: 'method' },
  { label: 'charAt', insertText: 'charAt(${1:i})', description: 'Chuỗi: ký tự ở vị trí i', kind: 'method' },
  { label: 'substring', insertText: 'substring(${1:start}, ${2:end})', description: 'Chuỗi: cắt chuỗi con', kind: 'method' },
  { label: 'equals', insertText: 'equals(${1:other})', description: 'So sánh bằng nhau', kind: 'method' },
  { label: 'split', insertText: 'split(${1:" "})', description: 'Chuỗi: tách theo dấu phân cách', kind: 'method' },
  { label: 'toCharArray', insertText: 'toCharArray()', description: 'Chuỗi: chuyển thành mảng ký tự', kind: 'method' },
  { label: 'add', insertText: 'add(${1:x})', description: 'Danh sách hoặc tập hợp: thêm phần tử', kind: 'method' },
  { label: 'get', insertText: 'get(${1:i})', description: 'Danh sách hoặc map: lấy phần tử', kind: 'method' },
  { label: 'size', insertText: 'size()', description: 'Danh sách, tập hợp, map: số phần tử', kind: 'method' },
  { label: 'remove', insertText: 'remove(${1:x})', description: 'Xóa phần tử', kind: 'method' },
  { label: 'contains', insertText: 'contains(${1:x})', description: 'Kiểm tra có chứa phần tử', kind: 'method' },
  { label: 'put', insertText: 'put(${1:key}, ${2:value})', description: 'Map: gán giá trị cho khóa', kind: 'method' },
  { label: 'getOrDefault', insertText: 'getOrDefault(${1:key}, ${2:0})', description: 'Map: lấy giá trị, không có thì lấy mặc định', kind: 'method' },
  { label: 'containsKey', insertText: 'containsKey(${1:key})', description: 'Map: kiểm tra có khóa', kind: 'method' },
  { label: 'append', insertText: 'append(${1:x})', description: 'StringBuilder: nối thêm vào cuối', kind: 'method' },
];

const PYTHON_GLOBAL_SUGGESTIONS: CodeSuggestion[] = [
  { label: 'print', insertText: 'print($1)', description: 'In ra màn hình', kind: 'function' },
  { label: 'input', insertText: 'input()', description: 'Đọc một dòng', kind: 'function' },
  { label: 'int', insertText: 'int($1)', description: 'Chuyển thành số nguyên', kind: 'function' },
  { label: 'str', insertText: 'str($1)', description: 'Chuyển thành chuỗi', kind: 'function' },
  { label: 'float', insertText: 'float($1)', description: 'Chuyển thành số thực', kind: 'function' },
  { label: 'len', insertText: 'len($1)', description: 'Số phần tử hoặc độ dài chuỗi', kind: 'function' },
  { label: 'range', insertText: 'range($1)', description: 'Dãy số từ 0 đến n trừ 1', kind: 'function' },
  { label: 'sorted', insertText: 'sorted($1)', description: 'Trả về bản sắp xếp tăng dần', kind: 'function' },
  { label: 'sum', insertText: 'sum($1)', description: 'Tổng các phần tử', kind: 'function' },
  { label: 'min', insertText: 'min($1)', description: 'Phần tử nhỏ nhất', kind: 'function' },
  { label: 'max', insertText: 'max($1)', description: 'Phần tử lớn nhất', kind: 'function' },
  { label: 'abs', insertText: 'abs($1)', description: 'Giá trị tuyệt đối', kind: 'function' },
  { label: 'enumerate', insertText: 'enumerate($1)', description: 'Duyệt kèm chỉ số', kind: 'function' },
  { label: 'zip', insertText: 'zip($1)', description: 'Ghép từng cặp phần tử của nhiều list', kind: 'function' },
  { label: 'map', insertText: 'map($1)', description: 'Áp một hàm cho từng phần tử', kind: 'function' },
  { label: 'list', insertText: 'list($1)', description: 'Tạo list', kind: 'function' },
  { label: 'set', insertText: 'set($1)', description: 'Tạo tập hợp không trùng phần tử', kind: 'function' },
  { label: 'dict', insertText: 'dict($1)', description: 'Tạo dict', kind: 'function' },
  { label: 'reversed', insertText: 'reversed($1)', description: 'Duyệt theo thứ tự ngược', kind: 'function' },
];

const PYTHON_MEMBER_SUGGESTIONS: CodeSuggestion[] = [
  { label: 'append', insertText: 'append($1)', description: 'List: thêm vào cuối', kind: 'method' },
  { label: 'pop', insertText: 'pop($1)', description: 'List: lấy ra và xóa phần tử', kind: 'method' },
  { label: 'sort', insertText: 'sort($1)', description: 'List: sắp xếp tại chỗ', kind: 'method' },
  { label: 'reverse', insertText: 'reverse()', description: 'List: đảo ngược tại chỗ', kind: 'method' },
  { label: 'count', insertText: 'count($1)', description: 'Đếm số lần xuất hiện', kind: 'method' },
  { label: 'index', insertText: 'index($1)', description: 'Vị trí xuất hiện đầu tiên', kind: 'method' },
  { label: 'split', insertText: 'split($1)', description: 'Chuỗi: tách thành list', kind: 'method' },
  { label: 'strip', insertText: 'strip()', description: 'Chuỗi: bỏ khoảng trắng hai đầu', kind: 'method' },
  { label: 'join', insertText: 'join($1)', description: 'Chuỗi: ghép các phần tử của list', kind: 'method' },
  { label: 'upper', insertText: 'upper()', description: 'Chuỗi: chuyển thành chữ hoa', kind: 'method' },
  { label: 'lower', insertText: 'lower()', description: 'Chuỗi: chuyển thành chữ thường', kind: 'method' },
  { label: 'replace', insertText: 'replace(${1:old}, ${2:new})', description: 'Chuỗi: thay thế', kind: 'method' },
  { label: 'find', insertText: 'find($1)', description: 'Chuỗi: vị trí xuất hiện, không có thì trả -1', kind: 'method' },
  { label: 'keys', insertText: 'keys()', description: 'Dict: các khóa', kind: 'method' },
  { label: 'values', insertText: 'values()', description: 'Dict: các giá trị', kind: 'method' },
  { label: 'items', insertText: 'items()', description: 'Dict: các cặp khóa và giá trị', kind: 'method' },
  { label: 'get', insertText: 'get(${1:key}, ${2:0})', description: 'Dict: lấy giá trị, không có thì lấy mặc định', kind: 'method' },
  { label: 'add', insertText: 'add($1)', description: 'Set: thêm phần tử', kind: 'method' },
];

let suggestionsRegistered = false;

export function getShortcuts(language: CodeLanguage): CodeShortcut[] {
  if (language === 'python') {
    return PYTHON_SHORTCUTS;
  }
  return JAVA_SHORTCUTS;
}

function toCompletionKind(monaco: Monaco, kind: SuggestionKind): languages.CompletionItemKind {
  if (kind === 'keyword') {
    return monaco.languages.CompletionItemKind.Keyword;
  }
  if (kind === 'function') {
    return monaco.languages.CompletionItemKind.Function;
  }
  if (kind === 'method') {
    return monaco.languages.CompletionItemKind.Method;
  }
  if (kind === 'class') {
    return monaco.languages.CompletionItemKind.Class;
  }
  return monaco.languages.CompletionItemKind.Constant;
}

function findObjectBeforeDot(model: editor.ITextModel, position: Position, wordStartColumn: number): string | null {
  const textBeforeWord = model.getLineContent(position.lineNumber).substring(0, wordStartColumn - 1);
  const memberMatch = /([A-Za-z_][A-Za-z0-9_]*)\s*\.\s*$/.exec(textBeforeWord);
  if (memberMatch) {
    return memberMatch[1];
  }
  if (/[)\]]\s*\.\s*$/.test(textBeforeWord)) {
    return '';
  }
  return null;
}

function buildSuggestions(
  monaco: Monaco,
  language: CodeLanguage,
  objectBeforeDot: string | null,
  range: languages.CompletionItem['range'],
): languages.CompletionItem[] {
  const snippetRule = monaco.languages.CompletionItemInsertTextRule.InsertAsSnippet;
  const toItem = (suggestion: CodeSuggestion, sortPrefix: string): languages.CompletionItem => {
    return {
      label: suggestion.label,
      kind: toCompletionKind(monaco, suggestion.kind),
      insertText: suggestion.insertText,
      insertTextRules: snippetRule,
      detail: suggestion.description,
      sortText: sortPrefix + suggestion.label,
      range: range,
    };
  };

  if (objectBeforeDot !== null) {
    if (language === 'python') {
      return PYTHON_MEMBER_SUGGESTIONS.map((suggestion) => toItem(suggestion, '1'));
    }
    const classMembers = JAVA_MEMBER_SUGGESTIONS[objectBeforeDot];
    if (classMembers) {
      return classMembers.map((suggestion) => toItem(suggestion, '1'));
    }
    return JAVA_OBJECT_MEMBER_SUGGESTIONS.map((suggestion) => toItem(suggestion, '1'));
  }

  const items: languages.CompletionItem[] = [];
  for (const shortcut of getShortcuts(language)) {
    items.push({
      label: shortcut.prefix,
      kind: monaco.languages.CompletionItemKind.Snippet,
      insertText: shortcut.body,
      insertTextRules: snippetRule,
      detail: 'Viết tắt: ' + shortcut.description,
      documentation: shortcut.preview,
      sortText: '0' + shortcut.prefix,
      range: range,
    });
  }

  let globalSuggestions = JAVA_GLOBAL_SUGGESTIONS;
  let keywords = JAVA_KEYWORDS;
  if (language === 'python') {
    globalSuggestions = PYTHON_GLOBAL_SUGGESTIONS;
    keywords = PYTHON_KEYWORDS;
  }
  for (const suggestion of globalSuggestions) {
    items.push(toItem(suggestion, '1'));
  }
  for (const keyword of keywords) {
    items.push({
      label: keyword,
      kind: monaco.languages.CompletionItemKind.Keyword,
      insertText: keyword,
      detail: 'Từ khóa',
      sortText: '2' + keyword,
      range: range,
    });
  }
  return items;
}

function registerForLanguage(monaco: Monaco, language: CodeLanguage): void {
  monaco.languages.registerCompletionItemProvider(language, {
    triggerCharacters: ['.'],
    provideCompletionItems: (model: editor.ITextModel, position: Position) => {
      const word = model.getWordUntilPosition(position);
      const range = {
        startLineNumber: position.lineNumber,
        endLineNumber: position.lineNumber,
        startColumn: word.startColumn,
        endColumn: word.endColumn,
      };
      const objectBeforeDot = findObjectBeforeDot(model, position, word.startColumn);
      return {
        suggestions: buildSuggestions(monaco, language, objectBeforeDot, range),
      };
    },
  });
}

export function registerCodeSuggestions(monaco: Monaco): void {
  if (suggestionsRegistered) {
    return;
  }
  suggestionsRegistered = true;
  registerForLanguage(monaco, 'java');
  registerForLanguage(monaco, 'python');
}
